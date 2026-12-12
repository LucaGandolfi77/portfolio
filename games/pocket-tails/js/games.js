/* Pocket Tails: mini-game views (stub, replaced below as each game lands). */
export function startGame(id, c) {
  const g = { update() {}, quit() { c.finish({ id, score: 0, actor: c.actor }); } };
  return g;
}
