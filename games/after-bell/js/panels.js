/* Party and Echo panels (menu tabs) and the Remix Booth flow. */
import { h, avatar, sheet, toast } from './ui.js';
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
void ARCANA_ORDER;
