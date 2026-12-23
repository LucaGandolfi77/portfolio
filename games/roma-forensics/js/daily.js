/* Il raccordo del giorno — Serra's old job as a daily five-minute exercise. Two takes of the same shot, a clapper in
   between, one thing that does not match. The puzzle is pure data made from a seed (date), so the tests can check it;
   the stage only has to dress it. */
export const ROUNDS = 5, MAX = 4;   // points per round: 4 if found after a single change of take
/* where cast and boxes can stand in the first shot of each set: [x, z], all inside a phone held upright */
export const MARKS = {
  foro:     { people: [[-1.65, 1.2], [-.55, .2], [.5, 1.3]], things: [[-1.3, 3.0], [-.45, 3.25], [.4, 3.0]] },
  sartoria: { people: [[-.62, 1.3], [-.1, .1], [.42, -.7]], things: [[-.55, 2.55], [-.08, 2.8], [.38, 2.6]] },
  western:  { people: [[-1.25, 2.3], [-.2, .9], [.95, 1.9]], things: [[-.8, 4.5], [-.05, 4.75], [.7, 4.5]] },
  teatro3:  { people: [[-.95, 2.4], [0, .8], [1.0, 2.0]], things: [[-.72, 3.9], [0, 4.15], [.72, 3.9]] }
};
export const THINGS = ['lumino', 'can', 'tape', 'mirror', 'dagger', 'tunic', 'lighter', 'chain'];
export const POSES = ['idle', 'idle2', 'listen', 'think', 'write'];
/* from the easy change to the one only a continuity girl sees */
export const KINDS = [['gone', 'extra'], ['other', 'person'], ['swap'], ['pose'], ['turn']];
export const hash = (s) => { let x = 2166136261; for (const c of String(s)) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x >>> 0) % 2147483646 + 1; };
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** seed: any string; sets: the sets already visited; people: the models that may appear (closed cases only: no spoilers). */
export function makeDaily(seed, sets, people) {
  let s = hash(seed); const r = () => (s = (s * 48271) % 2147483647) / 2147483647, int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)], shuffle = (a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = int(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const order = []; while (order.length < ROUNDS) order.push(...shuffle(sets)); let prev = '';
  return KINDS.map((kinds, n) => {
    let set = order[n]; if (set === prev && sets.length > 1) set = sets.find((x) => x !== prev); prev = set; const M = MARKS[set], kind = pick(kinds), who = shuffle(people), things = shuffle(THINGS);
    const a = [...M.people.map(([x, z], i) => ({ key: 'p' + i, type: 'person', id: who[i], x, z, turn: 0, pose: pick(POSES) })), ...M.things.map(([x, z], i) => ({ key: 't' + i, type: 'thing', id: things[i], x, z }))], b = a.map((o) => ({ ...o })); let keys = [];
    const P = int(3), Q = 3 + int(3);
    if (kind === 'gone' || kind === 'extra') { (kind === 'gone' ? b : a)[Q].id = null; keys = [b[Q].key]; }
    if (kind === 'other') { b[Q].id = things[3]; keys = [b[Q].key]; }
    if (kind === 'person') { b[P].id = who[3]; keys = [b[P].key]; }
    if (kind === 'swap') { const R = 3 + (Q - 3 + 1 + int(2)) % 3; [b[Q].id, b[R].id] = [b[R].id, b[Q].id]; keys = [b[Q].key, b[R].key]; }
    if (kind === 'pose') { b[P].pose = pick(POSES.filter((x) => x !== a[P].pose && !(/^idle/.test(x) && a[P].pose === 'idle'))); keys = [b[P].key]; }
    if (kind === 'turn') { b[P].turn = pick([-1, 1]) * 1.15; keys = [b[P].key]; }
    return { set, light: r() < .5 ? 'scena' : 'servizio', kind, keys, a, b };
  });
}
export const points = (cuts, wrong) => Math.max(0, MAX + 1 - cuts - wrong);
/** Consecutive days, ending today or yesterday. */
export function streak(done, today = dayKey()) { let n = 0; const d = new Date(today + 'T12:00:00'); if (!done[today]) d.setDate(d.getDate() - 1); while (done[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }

/* ---- the screen ---- */
export async function playDaily({ h, btn, ibtn, t, sfx, show, layer, getWorld, still, puzzle, onDone, onQuit, alive }) {
  const world = await getWorld(); if (!alive()) return; if (world.kind !== '3d') return onQuit('no3d');
  let total = 0; const marks = [];
  for (const [n, R] of puzzle.entries()) {
    await world.load(R.set, { light: R.light }); if (!alive()) return; await world.dressTake(R.a, R.b); if (!alive()) return;
    let take = 0, cuts = 0, wrong = 0, busy = false, over = false; const note = h('p', { class: 'd-note', role: 'status' }, t('dStart')), hits = h('div', { class: 'd-hits' }), cut = btn('btn main clap', '', () => over ? next() : change(), { 'data-cut': '1' }), look = h('b', { class: 'd-take' }), pts = h('small', {}); let next = () => {};
    show('daily', h('header', { class: 'hud' }, ibtn('', 'l', t('back'), () => onQuit()), h('div', { class: 'hud-t' }, h('b', {}, t('daily')), h('span', { class: 'takes', role: 'img', 'aria-label': `${n + 1}/${ROUNDS}` }, ...puzzle.map((_, i) => h('i', { class: i < n ? 'on' : i === n ? 'on now' : '' })))), look), hits, h('footer', { class: 'd-foot' }, note, cut, pts));
    const label = () => { look.textContent = `${t('takeWord')} ${take + 1}`; cut.textContent = over ? t(n + 1 < ROUNDS ? 'dNext' : 'dEnd') : `${t('dCut')} ${2 - take}`; pts.textContent = over ? `${total} / ${ROUNDS * MAX}` : `${t('dWorth')}: ${points(Math.max(1, cuts), wrong)}`; };
    const place = () => { const seen = document.activeElement?.dataset?.key; hits.replaceChildren(...world.takeRects().map((q) => h('button', { type: 'button', class: 'd-hit' + (over && R.keys.includes(q.key) ? ' yes' : ''), 'data-key': q.key, 'aria-label': `${t(q.key[0] === 'p' ? 'dPerson' : 'dThing')} ${+q.key[1] + 1}`, style: `left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px;z-index:${q.z}`, onclick: () => guess(q.key) }))); if (seen) hits.querySelector(`[data-key=${seen}]`)?.focus({ preventScroll: true }); };
    async function change() { if (busy) return; busy = true; cuts++; sfx('clap'); const c = h('div', { class: 'd-clap' }, h('i', {}), h('b', {}, `${n + 1} / ${2 - take}`)); layer.append(c); await new Promise((r) => setTimeout(r, 260)); take = 1 - take; world.showTake(take); await new Promise((r) => setTimeout(r, still() ? 500 : 640)); c.remove(); busy = false; if (!alive()) return; if (cuts === 1) note.textContent = t('dFind'); label(); place(); }
    function guess(key) {
      if (busy || over) return; if (!cuts) { note.textContent = t('dFirst'); return; }
      if (!R.keys.includes(key)) { wrong++; sfx('no'); note.textContent = t('dSame'); label(); if (points(cuts, wrong) > 0) return; } else sfx('ok');
      over = true; const p = points(cuts, wrong); total += p; marks.push(p); note.textContent = `${t(p ? 'dYes' : 'dMissed')} ${t('d_' + R.kind)}`; label(); place(); cut.focus({ preventScroll: true });
    }
    label(); place(); const re = () => setTimeout(place, 60); addEventListener('resize', re); await new Promise((r) => { next = r; }); removeEventListener('resize', re); if (!alive()) return;
  }
  onDone(total, marks);
}
