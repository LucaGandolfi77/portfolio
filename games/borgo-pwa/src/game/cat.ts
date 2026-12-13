import type { CollisionWorld } from '../data/colliders';

type Point = { x: number; z: number };
const home = { x: -297, z: 7 };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export class CatWalk {
  position = { ...home };
  private trail: Point[] = [];
  private remaining = 0;
  affection = 0;
  get following() { return this.remaining > 0; }

  pet(player: Point) {
    this.affection = 1.3;
    this.remaining = 180;
    this.trail = [{ x: player.x, z: player.z }];
  }

  reset() {
    this.remaining = 0;
    this.affection = 0;
    this.trail = [];
    Object.assign(this.position, home);
  }

  step(player: Point, dt: number, world: Pick<CollisionWorld, 'isFree'>) {
    this.affection = Math.max(0, this.affection - dt);
    if (!this.following || dt <= 0) return false;
    this.remaining -= dt;
    const last = this.trail[this.trail.length - 1];
    if (this.remaining <= 0 || distance(last, player) > 5 || this.trail.length > 100) {
      this.reset();
      return false;
    }
    if (distance(last, player) >= 0.3) this.trail.push({ x: player.x, z: player.z });
    if (distance(this.position, player) < 1.15) {
      this.trail = [{ x: player.x, z: player.z }];
      return false;
    }
    if (this.affection > 0) return false;
    while (this.trail.length > 1 && distance(this.position, this.trail[0]) < 0.15) this.trail.shift();
    const target = this.trail[0];
    const fraction = Math.min(1, dt * 6 / Math.max(distance(this.position, target), 0.001));
    const x = this.position.x + (target.x - this.position.x) * fraction;
    const z = this.position.z + (target.z - this.position.z) * fraction;
    if (!world.isFree(x, z, 0.2)) return false;
    this.position.x = x;
    this.position.z = z;
    return true;
  }
}
