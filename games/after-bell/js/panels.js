/* Party and Echo panels (menu tabs) and the Remix Booth flow. */
import { h, avatar, sheet, toast, loc } from './ui.js';
import { t } from './strings.js';
import { skillName, spName } from './strings-rpg.js';
import * as P from './party.js';
import * as SIM from './sim.js';
import * as F from './fusion.js';
import { CAST } from './data/cast.js';
import { ITEMS } from './data/items.js';
import { SPECIES, ARCANA_ORDER } from './data/echoes.js';
import { SKILLS, EL_ICON } from './data/skills.js';
import * as AUDIO from './music.js';
import { turntable } from './snap.js';
import { DUNGEONS, DUNGEON_ORDER } from './data/dungeons.js';
import { CLUES, cluesFound, clueFlag } from './data/clues.js';
import * as CAL from './calendar.js';
import { MILESTONES, pageState, pagesFound, claimMilestones } from './book.js';

const who = (s, id) => (id === 'you' ? s.name : CAST[id]?.short || id);
const skillLine = (ids) => ids.filter((k) => k !== 'strike').map((k) => `${EL_ICON[SKILLS[k]?.el] || ''}${skillName(k)}`).join(' · ') || '—';

export function partyPanel(s, ctx, redraw = () => ctx.rerender?.()) {
  P.ensureParty(s);
  const wrap = h('div', null);
  wrap.append(h('div', { class: 'muted', style: { marginBottom: '6px' } }, t('pn.active_hint')));
  for (const id of s.party) {
    const c = P.currentHP(s, id), on = s.active.includes(id), ch = s.chars[id], e = P.echoOf(s, id);
    const props = SIM.equipOwned(s, id), gear = Object.keys(s.items).filter((i) => ITEMS[i]?.kind === 'gear');
    const row = h('div', { class: 'card' },
      h('div', { class: 'linkrow' }, avatar(id === 'you' ? 'me' : id), h('div', { class: 'grow' },
        h('b', { class: 'display', style: { fontSize: '17px' } }, `${who(s, id)}  Lv${ch.lv}`),
        h('div', { class: 'muted' }, `HP ${c.hp}/${c.st.hpMax} · SP ${c.sp}/${c.st.spMax} · ${t('pn.pw')} ${Math.round(c.st.pw)} · ${t('pn.wi')} ${Math.round(c.st.wi)} · ${t('pn.gr')} ${Math.round(c.st.gr)} · ${t('pn.sd')} ${Math.round(c.st.sd)}`),
        h('div', { class: 'muted' }, `✦ ${e ? spName(e.sp) + ' Lv' + e.lv : '—'}: ${skillLine(c.st.skills)}`))),
      h('div', { class: 'btn-row', style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' } },
        id !== 'you' ? h('button', { class: 'btn' + (on ? '' : ' pale'), style: { flex: 1 }, onclick: () => { const next = on ? s.active.filter((x) => x !== id) : [...s.active, id]; if (!on && next.length > 4) { toast(t('pn.full')); return; } P.setActive(s, next); AUDIO.sfx('tap'); redraw(); } }, on ? t('pn.in') : t('pn.out')) : null,
        props.length > 1 ? h('button', { class: 'btn pale', style: { flex: 1 }, onclick: () => sheet(t('pn.prop'), props.map((i) => ({ label: `${t('item.' + i)}  (+${ITEMS[i].atk})`, tag: s.equipped[id] === i ? '✔' : '', run: () => { SIM.equip(s, id, i); redraw(); } })), () => {}) }, `⚔ ${t('item.' + s.equipped[id])}`) : null,
        gear.length ? h('button', { class: 'btn pale', style: { flex: 1 }, onclick: () => sheet(t('pn.gear'), [{ label: t('pn.nogear'), run: () => { SIM.equipGear(s, id, null); redraw(); } }, ...gear.map((i) => ({ label: `${ITEMS[i].icon} ${t('item.' + i)}`, tag: s.gear[id]?.acc === i ? '✔' : '', run: () => { SIM.equipGear(s, id, i); redraw(); } }))], () => {}) }, `🎽 ${s.gear[id]?.acc ? t('item.' + s.gear[id].acc) : t('pn.gear')}`) : null));
    wrap.append(row);
  }
  return wrap;
}

export function echoPanel(s, ctx, redraw = () => ctx.rerender?.()) {
  P.ensureParty(s);
  const wrap = h('div', null);
  if (s.flags.boiler) wrap.append(h('button', { class: 'btn alt', onclick: () => remixFlow(s, redraw) }, '🎛 ' + t('pn.remix')));
  wrap.append(h('div', { class: 'muted', style: { margin: '6px 0' } }, t('pn.echo_hint', { n: s.roster.length, max: P.MAX_ECHOES })));
  for (const e of s.roster) {
    const sp = SPECIES[e.sp], eq = s.chars.you.echo === e.uid;
    wrap.append(h('div', { class: 'card' + (eq ? ' hot' : '') },
      h('div', { class: 'row' }, h('div', { class: 'grow' }, h('b', { class: 'display', style: { fontSize: '16px' } }, `${spName(e.sp)}  Lv${e.lv}`), h('div', { class: 'muted' }, `${t('arcana.' + sp.arc)} · ${t('pn.weak')}: ${sp.aff.w.map((x) => EL_ICON[x]).join('') || '—'}`), h('div', { class: 'muted' }, skillLine(e.skills))),
        h('button', { class: 'btn' + (eq ? '' : ' pale'), style: { width: 'auto' }, disabled: eq, onclick: () => { P.equipEcho(s, e.uid); AUDIO.sfx('pick'); redraw(); } }, eq ? '✔' : t('pn.equip')))));
  }
  return wrap;
}

function pick(s, title, list, exclude) {
  return new Promise((res) => sheet(title, list.filter((e) => !exclude.includes(e.uid)).map((e) => ({ label: `${spName(e.sp)} Lv${e.lv}`, detail: t('arcana.' + SPECIES[e.sp].arc), run: () => res(e) })), () => res(null)));
}
export async function remixFlow(s, redraw) {
  const free = s.roster.filter((e) => e.uid !== s.chars.you.echo);
  if (free.length < 2) { toast(t('pn.remix_need')); return; }
  const a = await pick(s, t('pn.remix_a'), free, []); if (!a) return;
  const b = await pick(s, t('pn.remix_b'), free, [a.uid]); if (!b) return;
  const pv = F.preview(s, a, b); if (!pv) return;
  await new Promise((res) => sheet(`${spName(a.sp)} + ${spName(b.sp)}`, [
    { label: `▶ ${spName(pv.sp)} Lv${pv.lv}`, detail: skillLine(pv.skills) + (pv.inherited.length ? `  (${t('pn.inherit')}: ${pv.inherited.map(skillName).join(', ')})` : ''), run: () => { const e = F.remix(s, a.uid, b.uid); if (e) { AUDIO.sfx('levelup'); toast(t('pn.remixed', { name: spName(e.sp) }), 'gold'); } redraw(); res(); } },
  ], res));
}

/* ---------- the Yearbook: one page per Rerun, filled in as you meet, beat and sign them ---------- */
const sorted = () => Object.values(SPECIES).sort((a, b) => (a.arc === 'boss' ? 99 : ARCANA_ORDER.indexOf(a.arc)) - (b.arc === 'boss' ? 99 : ARCANA_ORDER.indexOf(b.arc)) || a.lv - b.lv);
export function yearbookPanel(s, ctx, redraw = () => ctx.rerender?.()) {
  const got = claimMilestones(s); if (got.length) { for (const it of got) toast(t('yb.gift', { name: t('item.' + it) }), 'gold'); AUDIO.sfx('levelup'); }
  const list = sorted(), have = pagesFound(s), total = list.length, wrap = h('div', null);
  const next = MILESTONES.find(([n]) => have < n);
  wrap.append(h('div', { class: 'card hot' }, h('b', { class: 'display' }, t('yb.pages', { n: have, max: total })), h('div', { class: 'bar' }, h('i', { style: { width: Math.round(have / total * 100) + '%', '--c': '#f7b500' } })),
    h('div', { class: 'muted' }, next ? t('yb.next', { n: next[0], name: t('item.' + next[1]) }) : t('yb.done'))));
  const grid = h('div', { class: 'yb-grid' });
  for (const sp of list) {
    const st = pageState(s, sp.id);
    grid.append(h('button', { class: 'yb-card' + (st.met ? '' : ' off') + (st.signed ? ' signed' : ''), disabled: !st.met, onclick: () => openPage(s, sp, st) },
      h('span', { class: 'yb-n' }, st.met ? spName(sp.id) : '???'), h('small', null, st.met ? `${t('arcana.' + (sp.arc === 'boss' ? 'teacher' : sp.arc))} · Lv${sp.lv}` : t('yb.unknown')), st.signed ? h('i', { class: 'yb-stamp' }, '✍') : null));
  }
  wrap.append(grid);
  return wrap;
}
async function openPage(s, sp, st) {
  AUDIO.sfx('tap');
  const img = h('img', { class: 'yb-turn', alt: '', width: 200, height: 200 }), fallback = h('div', { class: 'yb-fallback' }, '📖');
  const aff = (k, label) => sp.aff[k].length ? `${label}: ${sp.aff[k].map((x) => EL_ICON[x] || x).join(' ')}` : null;
  const lines = [st.weak ? [aff('w', t('pn.weak')), aff('r', t('yb.resist')), aff('n', t('yb.null')), aff('d', t('yb.drain')), aff('p', t('yb.repel'))].filter(Boolean).join('   ') || t('yb.noweak') : t('yb.unscanned'),
    `${t('yb.skills')}: ${skillLine(sp.sk.map(([, k]) => k))}`, st.signed ? '✍ ' + t('yb.signed') : t('yb.notsigned'), t('yb.record', { seen: st.seen, def: st.def })];
  const body = h('div', { class: 'yb-page' }, h('div', { class: 'yb-stage' }, fallback, img), ...lines.map((l) => h('div', { class: 'muted' }, l)));
  let timer = null;
  const close = sheet(spName(sp.id) + `  Lv${sp.lv}`, [], () => clearInterval(timer));
  const box = document.querySelector('.sheet'); if (box) box.insertBefore(body, box.children[1]);
  const frames = await turntable(sp.model || sp.id);
  if (frames.length) { fallback.remove(); let i = 0; img.src = frames[0]; timer = setInterval(() => { if (!img.isConnected) { clearInterval(timer); return; } i = (i + 1) % frames.length; img.src = frames[i]; }, 110); }
  void close;
}

/* Journal: what is due, who is ready for a rank-up, and the 1989 case file. */
export function journalPanel(s) {
  const wrap = h('div', null), today = CAL.isoOfDay(s.day);
  const goals = [];
  for (const id of DUNGEON_ORDER) {
    const d = DUNGEONS[id]; if (!d || !s.flags[d.openFlag] || s.flags[d.bossFlag]) continue;
    const left = Math.max(0, CAL.dayOfISO(d.deadline) - CAL.dayOfISO(today)), closed = d.soft && today > d.deadline;
    goals.push(h('div', { class: 'card' }, h('b', null, t('dg.' + id)), h('div', { class: 'muted' }, closed ? t('jr.closed') : `${d.soft ? t('jr.optional') + ' · ' : ''}${t('jr.days', { n: left })}`)));
  }
  for (const id of Object.keys(s.links)) { const li = SIM.linkInfo(s, id); if (li?.ready) goals.push(h('div', { class: 'card' }, h('b', null, `⭐ ${CAST[id].short}`), h('div', { class: 'muted' }, t('link.ready')))); }
  wrap.append(h('h3', { class: 'display' }, t('jr.goals')), ...(goals.length ? goals : [h('div', { class: 'muted' }, t('jr.none'))]));
  if (s.flags.bell_heard) {
    const found = cluesFound(s);
    wrap.append(h('h3', { class: 'display', style: { marginTop: '14px' } }, t('jr.case', { n: found.length, max: CLUES.length })));
    for (const c of CLUES) wrap.append(s.flags[clueFlag(c)] ? h('div', { class: 'card' }, h('b', null, loc(c.title)), h('div', { class: 'muted' }, loc(c.text))) : h('div', { class: 'card muted' }, '???  ·  ' + t('jr.src.' + c.src)));
  }
  return wrap;
}
