/** Points and lanterns: goals first, then a clean hand, then daring. */
export function score(S) {
  const s = S.stats, won = S.over?.how === 'win', opt = S.goals.filter((g) => g.optional), got = opt.filter((g) => g.state === 'done').length, acc = s.shots ? Math.min(1, s.hits / s.shots) : 0, lamps = !won ? 0 : opt.length < 2 ? (got === opt.length ? 3 : 1) : Math.min(3, 1 + got);
  const p = won ? 1000 + got * 400 + Math.round(acc * 600) + Math.min(400, Math.round(s.far / 2.5)) + s.best * 40 + Math.round(S.cover * 2) + Math.max(0, Math.round(300 - S.t)) - s.badPunta * 150 : 0, k = { guidata: 1, assistita: 1.3, occhio: 1.6 }[S.assist] * [.85, 1, 1.25][S.level]; return { won, lamps, acc, got, total: Math.max(0, Math.round(p * k / 10) * 10), time: S.t, far: s.far, shots: s.shots, best: s.best };
}
