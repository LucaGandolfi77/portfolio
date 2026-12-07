import type { Rect } from './Fighter';
import type { ItemSpriteKind } from '../render/AssetLoader';
import { GRAVITY, GROUND_Y, WALL_L, WALL_R } from '../game/constants';
import type { Platform } from '../game/types';

export class StageItem {
  readonly id: string;
  readonly kind: ItemSpriteKind;
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  hp = 18;
  age = 0;
  life = 14;
  dead = false;
  onGround = false;
  lastHitBy: string | null = null;
  private floatPhase: number;

  constructor(id: string, kind: ItemSpriteKind, x: number, y: number) {
    this.id = id;
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.floatPhase = Math.random() * Math.PI * 2;
    if (kind === 'smash_ball') {
      this.hp = 16;
      this.life = 18;
      this.vx = (Math.random() > 0.5 ? 1 : -1) * 48;
    } else if (kind === 'crate') {
      this.hp = 10;
      this.life = 16;
    } else if (kind === 'bomb') {
      this.hp = 6;
      this.life = 6;
    }
  }

  get size() { return this.kind === 'smash_ball' ? 22 : this.kind === 'crate' ? 24 : 18; }

  get rect(): Rect {
    const s = this.size;
    return { x: this.x - s / 2, y: this.y - s / 2, w: s, h: s };
  }

  update(dt: number, platforms: Platform[]) {
    if (this.dead) return;
    this.age += dt;
    if (this.age >= this.life) {
      this.dead = true;
      return;
    }

    if (this.kind === 'smash_ball') {
      this.x += this.vx * dt;
      this.y += Math.sin(this.age * 2.4 + this.floatPhase) * 32 * dt;
      if (this.x < WALL_L + 30) { this.x = WALL_L + 30; this.vx = Math.abs(this.vx); }
      if (this.x > WALL_R - 30) { this.x = WALL_R - 30; this.vx = -Math.abs(this.vx); }
      this.y = Math.max(54, Math.min(GROUND_Y - 36, this.y));
      return;
    }

    const prevBottom = this.y + this.size / 2;
    this.vy += GRAVITY * 0.65 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= Math.max(0, 1 - dt * 5);

    if (this.vy >= 0) {
      if (prevBottom <= GROUND_Y + 2 && this.y + this.size / 2 >= GROUND_Y) {
        this.y = GROUND_Y - this.size / 2;
        this.vy = 0;
        this.onGround = true;
      } else {
        for (const p of platforms) {
          if (this.x < p.x || this.x > p.x + p.w) continue;
          if (prevBottom <= p.y + 2 && this.y + this.size / 2 >= p.y) {
            this.y = p.y - this.size / 2;
            this.vy = 0;
            this.onGround = true;
            break;
          }
        }
      }
    }
  }
}
