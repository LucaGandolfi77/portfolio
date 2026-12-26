// The tactics board: same component before and during a match.
import { PLANS, PLAN_IDS, MENTALITY, INTENSITY, SHAPE_IDS, SHAPES, planEdge, roleFit } from '../engine/tactics.js';
import { overall } from '../engine/people.js';
import { t, esc } from './i18n.js';
import { icon } from './sheet.js';
const low = (k) => t(k).toLowerCase();
export const edgeKey = (e) => (e > 0 ? 'up' : e < 0 ? 'down' : 'even');
export const edgeTag = (e) => `<span class="edge ${edgeKey(e)}">${icon(edgeKey(e))}${t(`edge.${edgeKey(e)}.s`)}</span>`;
export const seg = (name, ids, cur, key, label) => `<fieldset class="seg" data-seg="${name}"><legend>${label}</legend><div>${ids.map((i) => `<button type="button" class="btn" data-v="${i}" aria-pressed="${i === cur}">${key ? t(key + i) : i}</button>`).join('')}</div></fieldset>`;
export function planCards(cur, against, next) {
  return `<div class="plans" role="group" aria-label="${esc(t('ui.plan'))}">${PLAN_IDS.map((p) => { const [a, b] = PLANS[p].beats, l = PLAN_IDS.filter((q) => PLANS[q].beats.includes(p)); return `<button type="button" class="btn plan" data-plan="${p}" aria-pressed="${p === (next || cur)}"><b>${t('plan.' + p)}</b>${against ? edgeTag(planEdge(p, against)) : ''}<small>${t(`plan.${p}.d`)}</small><small class="rel">${t('plan.beats', { a: low('plan.' + a), b: low('plan.' + b) })}. ${t('plan.loses', { a: low('plan.' + l[0]), b: low('plan.' + l[1]) })}.</small></button>`; }).join('')}</div>`;
}
export const boardHTML = (s, against) => `${planCards(s.plan, against, s.next?.plan)}${seg('mentality', Object.keys(MENTALITY), s.mentality, 'ment.', t('ui.mentality'))}${seg('intensity', Object.keys(INTENSITY), s.intensity, 'int.', t('ui.intensity'))}${seg('shape', SHAPE_IDS, s.shape, '', t('ui.shape'))}`;
/** Wires a board; set(change) is told {plan|mentality|intensity|shape}. */
export function wireBoard(el, set) {
  el.addEventListener('click', (e) => { const p = e.target.closest('[data-plan]'), v = e.target.closest('[data-v]'); if (p) { el.querySelectorAll('[data-plan]').forEach((b) => b.setAttribute('aria-pressed', b === p)); set({ plan: p.dataset.plan }); } else if (v) { const f = v.closest('[data-seg]'); f.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-pressed', b === v)); set({ [f.dataset.seg]: v.dataset.v }); } });
}
export const bar = (v, label, cls = '') => `<span class="bar ${cls} ${v < 55 ? 'low' : v < 70 ? 'mid' : ''}" role="img" aria-label="${esc(label)} ${Math.round(v)}%"><i style="width:${Math.round(v)}%"></i></span>`;
export function manRow(p, slot, energy, extra = '') { const r = slot || p.role, f = roleFit(r, p.role); return `<span class="rs">${t('rs.' + r)}</span><span class="nm"><b>${esc(p.last)}</b><small>${f < 0.88 ? t('sub.unfit') + ' · ' : ''}${extra || t('role.' + p.role)}</small></span>${bar(energy, t('energy'))}<span class="ov">${Math.round(overall(p, r) * f)}</span>`; }
export const slotOf = (shape, k) => SHAPES[shape][k][0];
