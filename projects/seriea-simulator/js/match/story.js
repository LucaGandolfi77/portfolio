// Turns the match log into words: one line now, the reasons afterwards.
import { t, pick, num } from '../ui/i18n.js';
export function sayLine(e, M) { // M: { match, name(side), man(side,id) }
  const T = e.side != null ? M.name(e.side) : '', n = e.id && M.man(e.side, e.id);
  switch (e.type) {
    case 'kickoff': return pick('say.kickoff', M.match.seed);
    case 'plan': return t('say.plan', { t: T, p: t('plan.' + e.plan) });
    case 'replan': return t('say.replan', { t: T, p: t('plan.' + e.plan) });
    case 'mood': return t('say.mood', { t: T, p: t('ment.' + e.mentality).toLowerCase() });
    case 'sub': return t('say.sub', { t: T, a: M.man(e.side, e.in), b: M.man(e.side, e.out) });
    case 'yellow': case 'red': case 'injury': return t('say.' + e.type, { t: T, n });
    default: return '';
  }
}
/** Something worth saying in a quiet minute, or ''. */
export function flowLine(M, me) {
  const { match } = M, m = Math.floor(match.minute), s = match.sides[me], o = match.sides[1 - me];
  if (m % 17 === 7 && match.edge(me)) { const up = match.edge(me) > 0, a = t('plan.' + s.plan), b = t('plan.' + o.plan); return t(up ? 'say.edge.up' : 'say.edge.down', { p: up ? a : a.toLowerCase(), q: up ? b.toLowerCase() : b }); }
  if (m > 52 && m % 6 === 4) { const id = s.lineup.filter((q) => q && s.by.get(q).role !== 'GK').sort((a, b) => s.energy[a] - s.energy[b])[0]; if (id && s.energy[id] < 66) return t('say.tired', { n: M.man(me, id), e: Math.round(s.energy[id]) }); }
  if (m % 7 !== 3) return '';
  const k = match.momentum; if (Math.abs(k) < 0.2) return pick('say.flow.even', m * 7 + match.seed % 5); return pick('say.flow.up', m, { t: M.name(k > 0 ? 0 : 1) });
}
export function reasonFor(d) { // one honest sentence about how a moment ended
  const x = Math.max(1, Math.round(d.xg * 100)); if (d.type === 'wide') return t(d.xg > 0.3 ? 'why.res.widebig' : 'why.res.wide', { x }); if (d.type === 'saved' || (d.type === 'corner' && d.shots)) return t('why.res.saved', { x });
  return ['intercepted', 'tackled', 'offside', 'blocked'].includes(d.type) ? t('why.res.' + d.type) : '';
}
/** The two or three things that explain the score, strongest first. */
export function analyse(match, me) {
  const s = match.sides[me], o = match.sides[1 - me], out = [], add = (w, k, v) => out.push({ w, text: t(k, v) }), avg = (q) => { const l = q.lineup.filter((id) => id && q.by.get(id).role !== 'GK'); return l.reduce((a, id) => a + q.energy[id], 0) / Math.max(1, l.length); };
  const mins = Math.max(1, match.minute), po = Math.round((o.st.poss / mins) * 100), e = Math.round(avg(s)), f = Math.round(avg(o)), saves = Math.max(0, s.st.on - s.goals), mine = Math.max(0, o.st.on - o.goals), dx = s.goals - s.st.xg;
  if (s.st.red || o.st.red) add(4, 'an.red');
  if (s.st.edgeUp >= 2 && s.st.edgeUp > s.st.edgeDown) add(1.2 + s.st.edgeUp * 0.45, 'an.planup', { n: s.st.edgeUp });
  if (o.st.edgeUp >= 2 && o.st.edgeUp > o.st.edgeDown) add(1.2 + o.st.edgeUp * 0.45, 'an.plandown', { n: o.st.edgeUp, p: t('plan.' + s.plan), q: t('plan.' + o.plan).toLowerCase() });
  if (dx > 0.8) add(1 + dx, 'an.lucky', { x: num(s.st.xg, 1) }); if (dx < -0.8) add(1 - dx, 'an.unlucky', { x: num(s.st.xg, 1) });
  if (saves >= 3) add(saves * 0.7, 'an.keeper', { n: saves }); if (mine >= 2) add(mine * 0.75, 'an.mykeeper', { n: mine });
  if (e < 58 && e < f - 3) add(2.2, 'an.tired', { e }); else if (e > f + 7) add(1.7, 'an.fresh', { e, f });
  if (po >= 57) add(1.6, 'an.mid', { x: po }); if (s.st.shots <= 2 && s.goals < 2) add(1.5, 'an.few');
  if (!out.length) add(1, 'an.even'); return out.sort((a, b) => b.w - a.w).slice(0, 3).map((q) => q.text);
}
