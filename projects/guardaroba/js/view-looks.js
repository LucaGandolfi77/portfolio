/* Saved looks, what has been left hanging for a while, and the week. */
import { fill, ask, btn, chips, dropUrl, h, icb, sheet, thumb, toast } from './ui.js';
import { t, date } from './i18n.js';
import { S, emit, item, look, lookTitle, on, pic, removeLook, saveLook, setPlan, setWorn, title, today } from './state.js';
import { addDays, fits, forgotten, lastWorn, monday, uid } from './data/model.js';
import { keyOf, suggest } from './data/shuffle.js';
import { asWorn, dressIn, filters, lookImage, lookThumb, openLook, shareReady } from './view-dress.js';

let lroot, wroot, start = null; const pictureOf = (l) => thumb(`${l.id}/thumb`, () => pic(l.id, 'thumb'));
on((w) => { if (w.startsWith?.('thumb:')) dropUrl(`${w.slice(6)}/thumb`); if (/^(looks|items|diary|plan|thumb)/.test(w)) { if (lroot?.isConnected && !lroot.hidden) renderLooks(lroot); if (wroot?.isConnected && !wroot.hidden) renderWeek(wroot); } });

export function renderLooks(el) {
  lroot = el; const list = S.looks.filter((l) => fits(l, S.prefs)), old = forgotten(S.items.filter((i) => !i.sample), S.diary, today()).slice(0, 12), y = el.scrollTop;
  fill(el, h('header', { class: 'top' }, h('h1', {}, t('looks')), h('p', { class: 'n' }, String(S.looks.length))), filters(() => renderLooks(el)), list.length ? h('div', { class: 'grid' }, list.map((l) => h('button', { type: 'button', class: 'look', 'aria-label': lookTitle(l), onclick: () => detail(l.id) }, pictureOf(l), h('span', {}, lookTitle(l))))) : h('div', { class: 'empty' }, h('h2', {}, t('noLooks')), h('p', {}, t('noLooksSub')), btn('btn main', 'dress', t('goDress'), () => emit('go:dress'))),
    old.length > 0 && h('section', { class: 'old' }, h('h2', {}, t('forgotten')), h('p', { class: 'hint' }, t('forgottenSub')), h('div', { class: 'strip' }, old.map(({ item: i, days }) => h('button', { type: 'button', class: 'card', 'aria-label': `${title(i)}, ${t('days', { n: days })}`, onclick: () => { const l = suggest(S.items, { today: today(), last: lastWorn(S.diary), keep: [i], occasion: S.prefs.occasion }); dressIn(l.length ? l : [i]); emit('go:dress'); } }, thumb(`${i.id}/thumb`, () => pic(i.id, 'thumb')), h('em', {}, t('days', { n: days }))))))); el.scrollTop = y;
}
function detail(id) {
  const l = look(id), on1 = S.diary.some((d) => d.date === today() && d.look === id);
  const s = sheet(lookTitle(l), h('div', { class: 'form' }, h('div', { class: 'shotbox' }, pictureOf(l)), l.stale && h('p', { class: 'hint' }, t('updated')), h('p', { class: 'hint' }, l.worn.map((w) => item(w.id)).filter(Boolean).map(title).join(' · ')), btn('btn main wide', 'dress', t('openLook'), () => { s.close(); openLook(l); emit('go:dress'); }), btn('btn wide', 'check', on1 ? t('woreTodayDone') : t('woreToday'), async () => { await setWorn(today(), l, !on1); s.close(); if (!on1) toast(t('woreTodayDone')); }), btn('btn wide', 'share', t('share'), async () => { s.close(); shareReady(await lookImage(l.worn, l.name)); }), btn('btn danger wide', 'trash', t('deleteLook'), async () => { if (await ask(t('deleteLookQ'), t('delete'))) { s.close(); await removeLook(id); } })));
}

export function renderWeek(el) {
  wroot = el; start ||= monday(today()); const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), y = el.scrollTop, now = today(), empty = days.filter((d) => d >= now && !S.plan.some((p) => p.date === d));
  fill(el, h('header', { class: 'top' }, h('h1', {}, t('week')), h('div', { class: 'turn' }, icb('left', t('prevWeek'), () => { start = addDays(start, -7); renderWeek(el); }), h('p', { class: 'n' }, days[0] <= now && days[6] >= now ? t('thisWeek') : `${date(days[0], { day: 'numeric', month: 'short' })} – ${date(days[6], { day: 'numeric', month: 'short' })}`), icb('right', t('nextWeek'), () => { start = addDays(start, 7); renderWeek(el); }))),
    empty.length > 0 && btn('btn', 'spark', t('fillWeek'), () => fillWeek(empty), { id: 'fill' }), h('ol', { class: 'days' }, days.map((d) => { const p = S.plan.find((x) => x.date === d), l = p && look(p.look), w = S.diary.some((x) => x.date === d && l && x.look === l.id); return h('li', { class: d === now ? 'now' : '' }, h('div', { class: 'd' }, h('strong', {}, date(d, { weekday: 'long' })), h('small', {}, d === now ? t('today') : date(d, { day: 'numeric', month: 'short' }))), h('button', { type: 'button', class: 'slot', 'aria-label': `${date(d, { weekday: 'long', day: 'numeric', month: 'long' })}: ${l ? lookTitle(l) : t('planDay')}`, onclick: () => pickFor(d) }, l ? [pictureOf(l), h('span', {}, lookTitle(l))] : h('span', { class: 'plus' }, '+')), l && d <= now && h('button', { type: 'button', class: 'chip', 'aria-pressed': String(w), onclick: () => setWorn(d, l, !w) }, t('worn'))); }))); el.scrollTop = y;
}
function pickFor(d) {
  const p = S.plan.find((x) => x.date === d); if (!S.looks.length) return toast(t('planEmpty'), [t('goDress'), () => emit('go:dress')]);
  const s = sheet(date(d, { weekday: 'long', day: 'numeric', month: 'long' }), h('div', { class: 'grid' }, S.looks.map((l) => h('button', { type: 'button', class: 'look', 'aria-pressed': String(p?.look === l.id), 'aria-label': lookTitle(l), onclick: async () => { await setPlan(d, l.id); s.close(); } }, pictureOf(l), h('span', {}, lookTitle(l))))), { foot: p && [btn('btn', 'dress', t('openLook'), () => { s.close(); openLook(look(p.look)); emit('go:dress'); }), btn('btn', 'x', t('clearDay'), async () => { await setPlan(d, null); s.close(); })] });
}
/** Uses saved looks that suit the season first; makes new ones only when those run out. */
async function fillWeek(days) {
  const used = new Set(S.plan.map((p) => p.look)), seen = new Set(S.looks.map((l) => l.worn.map((w) => w.id).sort().join())); let n = 0, k = Math.max(0, ...S.looks.map((l) => l.n || 0)); const free = S.looks.filter((l) => !used.has(l.id) && fits(l, S.prefs)), recent = new Set(S.plan.flatMap((p) => look(p.look)?.worn.map((w) => w.id) || []));
  document.getElementById('fill')?.setAttribute('disabled', ''); for (const d of days) { let l = free.shift(); if (!l) { const got = suggest(S.items, { ...S.prefs, today: d, last: lastWorn(S.diary), recent, seen }); if (got.length < 2) break; seen.add(keyOf(got)); for (const i of got) recent.add(i.id); l = { id: uid(), n: ++k, name: '', seasons: [], occasions: [], worn: asWorn(got), at: Date.now() + n, added: today() }; await saveLook(l, await lookThumb(l.worn)); } await setPlan(d, l.id); n++; } toast(n ? t('filled', { n }) : t('nothingToSuggest'));
}
export { chips };
