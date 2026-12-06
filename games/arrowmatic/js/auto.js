/*
 * Arrowmatic — pure auto-mode steering.
 *
 * The auto mode is intentionally simple: it should stand still and shoot as
 * much as possible, retreat only when an enemy gets close, dodge incoming
 * bullets, and never press outward against the arena edges.
 */

export const AUTO = {
  panic: 120,
  release: 165,
  danger: 100,
  edge: 76,
  hardEdge: 32,
  /* default weapon reach when the game does not pass one */
  range: 260,
  /* stop drifting to the centre when this close */
  centerSnap: 14,
  /* rarity order used when auto mode picks a level-up upgrade */
  rarity: { comune: 0, raro: 1, epico: 2, leggendaria: 3 },
};

/**
 * Pick the rarest upgrade of a draft offer (ties keep the offered order).
 * Used by auto mode so the player never has to open the draft screen.
 */
export function rarestPick(picks) {
  let best = null;
  let bestRank = -1;
  for (const pick of picks || []) {
    if (!pick) continue;
    const rank = AUTO.rarity[pick.r] ?? 0;
    if (rank > bestRank) {
      best = pick;
      bestRank = rank;
    }
  }
  return best;
}

function normalize(x, y) {
  const length = Math.hypot(x, y);
  return length > 0.0001 ? { x: x / length, y: y / length } : null;
}

function nearestEnemy(player, enemies) {
  let best = null;
  let bestDistance = Infinity;
  for (const enemy of enemies) {
    if (!enemy || enemy.dead) continue;
    const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y) - (enemy.r || 0);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = enemy;
    }
  }
  return best;
}

function nearestDrop(player, drops, type = null) {
  const wanted = Array.isArray(type) ? type : null;
  let best = null;
  let bestDistance = Infinity;
  for (const drop of drops) {
    if (!drop) continue;
    if (wanted && !wanted.includes(drop.type)) continue;
    if (!wanted && type && drop.type !== type) continue;
    const distance = Math.hypot(drop.x - player.x, drop.y - player.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = drop;
    }
  }
  return best ? { drop: best, distance: bestDistance } : null;
}

/* XP gems first, then coins: the nearest of the two, else drift to the centre. */
function gatherOrCenter(player, drops, width, height) {
  const loot = nearestDrop(player, drops, ['gem', 'coin']);
  if (loot && loot.distance > 20) {
    return { x: (loot.drop.x - player.x) / loot.distance, y: (loot.drop.y - player.y) / loot.distance };
  }
  const cx = width / 2 - player.x;
  const cy = height / 2 - player.y;
  const centerDistance = Math.hypot(cx, cy);
  if (centerDistance > AUTO.centerSnap) {
    return { x: cx / centerDistance, y: cy / centerDistance };
  }
  return { x: 0, y: 0 };
}

function incomingBulletDanger(player, bullets) {
  let x = 0;
  let y = 0;
  let active = false;
  for (const bullet of bullets) {
    const dx = player.x - bullet.x;
    const dy = player.y - bullet.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= AUTO.danger || distance < 0.001) continue;
    // Ignore bullets that are already moving away from the player.
    if (bullet.vx * dx + bullet.vy * dy <= 0) continue;
    const weight = (1 - distance / AUTO.danger) * 2.2;
    x += (dx / distance) * weight;
    y += (dy / distance) * weight;
    active = true;
  }
  return active ? { x, y } : null;
}

function applyEdges(player, width, height, x, y) {
  if (player.x < AUTO.edge && x < 0) x = 0;
  if (player.x > width - AUTO.edge && x > 0) x = 0;
  if (player.y < AUTO.edge && y < 0) y = 0;
  if (player.y > height - AUTO.edge && y > 0) y = 0;

  // If the player is pinned to the very edge, add a gentle inward nudge.
  if (player.x < AUTO.hardEdge) x = Math.max(x, 0.3);
  if (player.x > width - AUTO.hardEdge) x = Math.min(x, -0.3);
  if (player.y < AUTO.hardEdge) y = Math.max(y, 0.3);
  if (player.y > height - AUTO.hardEdge) y = Math.min(y, -0.3);

  return normalize(x, y);
}

/**
 * Compute one auto-mode movement vector.
 *
 * Return value:
 *   { move: {x,y} | null, fleeing: boolean }
 *
 * `move` is a normalized direction. `null` means: stand still and shoot.
 */
export function computeAutoMove({
  player,
  enemies = [],
  bullets = [],
  drops = [],
  width,
  height,
  fleeing = false,
  range = AUTO.range,
}) {
  const foes = enemies.filter((enemy) => enemy && !enemy.dead);
  let nextFlee = fleeing;
  let x = 0;
  let y = 0;
  const danger = incomingBulletDanger(player, bullets);

  if (!foes.length) {
    nextFlee = false;
    if (danger) {
      x = danger.x;
      y = danger.y;
    } else {
      const goal = gatherOrCenter(player, drops, width, height);
      x = goal.x;
      y = goal.y;
    }
    return { move: applyEdges(player, width, height, x, y), fleeing: nextFlee };
  }

  const target = nearestEnemy(player, foes);
  const targetSurface = target
    ? Math.hypot(target.x - player.x, target.y - player.y) - (target.r || 0)
    : Infinity;
  const inRange = targetSurface <= range;

  if (danger) {
    x = danger.x;
    y = danger.y;
  } else if (target && inRange) {
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.hypot(dx, dy) || 1;
    const surface = distance - (target.r || 0);

    if (surface < AUTO.panic) nextFlee = true;
    else if (surface > AUTO.release) nextFlee = false;

    if (nextFlee) {
      x = -dx / distance;
      y = -dy / distance;
    }
    // Otherwise stay still: the enemy is in the shooting dead zone.
  } else {
    // Nothing to shoot: collect XP gems / coins, or return to the centre.
    nextFlee = false;
    const goal = gatherOrCenter(player, drops, width, height);
    x = goal.x;
    y = goal.y;
  }

  // Survival exception: go for a nearby heart when badly hurt.
  if (player.hp < player.maxHp * 0.5) {
    const heart = nearestDrop(player, drops, "heart");
    if (heart && heart.distance < 230) {
      x = (heart.drop.x - player.x) / heart.distance;
      y = (heart.drop.y - player.y) / heart.distance;
    }
  }

  return { move: applyEdges(player, width, height, x, y), fleeing: nextFlee };
}
