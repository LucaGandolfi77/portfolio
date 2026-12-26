// Fixed world coordinates keep the same court on rotation and on every screen.
export const WIDTH = 360, HEIGHT = 554, SPAWN = 40, LIMIT = 80;
export const RADII = [26, 28, 30, 32, 34, 36, 38];
export const STEP = 1 / 120, GRACE = 2;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));

function pick() {
  const roll = Math.random();
  return [0.30, 0.55, 0.75, 0.87, 0.95, 0.99, 1].findIndex(p => p > roll);
}

export function createGame() {
  const current = pick();
  return {
    balls: [], current, next: current, score: 0, drops: 0, cooldown: 0,
    danger: 0, over: false, idle: 0, events: [], elapsed: 0
  };
}

export function bubble(type, x, y) {
  return { type, x, y, r: RADII[type], vx: 0, vy: 0, age: 0, impact: 0 };
}

export function guide(game, pointer) {
  const r = RADII[game.current];
  const x = clamp(pointer, r, WIDTH - r);
  let y = HEIGHT - r;
  for (const b of game.balls) {
    const h = (r + b.r) ** 2 - (x - b.x) ** 2;
    if (h > 0) y = Math.min(y, b.y - Math.sqrt(h));
  }
  return { x, y, r };
}

export function drop(game, pointer) {
  if (game.over || game.cooldown > 0) return false;
  const { x, y } = guide(game, pointer);
  if (y < SPAWN) return false;
  const b = bubble(game.current, x, SPAWN);
  b.vy = 120;
  // A tiny lateral bias breaks a perfectly vertical, unstable stack.
  const support = game.balls.find(other => Math.abs(other.x - x) < .05 &&
    Math.abs(other.y - other.r - b.r - y) < .05);
  if (support && support.type !== b.type) b.vx = x < WIDTH / 2 ? 3 : -3;
  game.balls.push(b);
  game.current = game.next;
  game.next = pick();
  game.idle = 0;
  game.drops++;
  game.cooldown = 0.27;
  return true;
}

function merge(game, a, b, i, j) {
  const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
  game.balls.splice(j, 1);
  game.balls.splice(i, 1);
  if (a.type + 1 < RADII.length) {
    const child = bubble(a.type + 1, x, y);
    child.vx = (a.vx + b.vx) * 0.42;
    child.vy = (a.vy + b.vy) * 0.32;
    child.impact = 1;
    game.balls.push(child);
  }
  game.score += 20;
  game.events.push({ x, y, type: a.type, age: 0 });
}

function walls(b) {
  if (b.x < b.r || b.x > WIDTH - b.r) {
    b.x = clamp(b.x, b.r, WIDTH - b.r);
    if ((b.x === b.r && b.vx < 0) || (b.x !== b.r && b.vx > 0)) b.vx *= -0.46;
  }
  if (b.y + b.r >= HEIGHT) {
    b.y = HEIGHT - b.r;
    if (b.vy > 0) {
      if (b.vy > 105) b.impact = Math.min(1, b.vy / 640);
      b.vy = b.vy > 75 ? -b.vy * 0.24 : 0;
      b.vx *= 0.97;
    }
  }
}

function contacts(game) {
  const balls = game.balls;
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, sum = a.r + b.r;
      if (d2 > sum * sum) continue;
      if (a.type === b.type) {
        merge(game, a, b, i, j);
        // Both indices changed. The next solver pass starts with the new list.
        return;
      }
      const d = Math.sqrt(d2);
      const nx = d ? dx / d : 1, ny = d ? dy / d : 0;
      // Mass proportional to area. Correct overlap independently of velocity.
      const share = b.r ** 2 / (a.r ** 2 + b.r ** 2);
      const depth = sum - d;
      a.x -= nx * depth * share;
      a.y -= ny * depth * share;
      b.x += nx * depth * (1 - share);
      b.y += ny * depth * (1 - share);
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const impulse = closing * (closing > 75 ? 1.28 : 1);
      a.vx -= nx * impulse * share;
      a.vy -= ny * impulse * share;
      b.vx += nx * impulse * (1 - share);
      b.vy += ny * impulse * (1 - share);
      if (closing > 105) a.impact = b.impact = Math.min(1, closing / 640);
    }
  }
}

export function step(game) {
  if (game.over || game.idle >= 0.6) return;
  game.cooldown = Math.max(0, game.cooldown - STEP);
  for (const b of game.balls) {
    b.age += STEP;
    b.impact = Math.max(0, b.impact - STEP * 5);
    b.vx *= 0.991;
    b.vy = Math.min(850, b.vy + 1510 * STEP);
    b.x += b.vx * STEP;
    b.y += b.vy * STEP;
    walls(b);
  }
  for (let pass = 0; pass < 7; pass++) {
    contacts(game);
    for (const b of game.balls) walls(b);
  }
  // An incoming drop must not count as overflow while crossing the line.
  const full = game.balls.some(b => b.age > 0.52 && b.y - b.r < LIMIT);
  game.danger = full ? game.danger + STEP : 0;
  if (game.danger >= GRACE) game.over = true;

  // Sleep the whole pile together. A merge cannot leave unsupported sleepers.
  const moving = game.balls.some(b => b.age < .55 || Math.abs(b.vx) + Math.abs(b.vy) > 9);
  game.idle = moving || full ? 0 : game.idle + STEP;
}

export function advance(game, delta) {
  game.elapsed += Math.min(0.1, delta);
  while (game.elapsed >= STEP) {
    step(game);
    game.elapsed -= STEP;
  }
}
