/* The windowsill garden screen: four pots on a shelf, tap one, then plant, water or pick. It repaints every few seconds while open. */
import { POTS, KINDS, STAGES, cleanSill, seedsOwned, stageOf, untilNext, canWater, plant, water, pick, minutesText, WATER_GAP, totalPicked } from './sill.js';
import { potArt } from './sillart.js';
import { t } from './strings.js';

export function initSill({ $, settings, persist, show, sound, onBack, onPick }) {
  let sel = -1, timer = 0;
  const sill = () => (settings.sill = cleanSill(settings.sill));
  function paint() {
    const s = sill(), now = Date.now(), row = $('sl-pots'); row.textContent = '';
    s.pots.forEach((p, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sill-pot' + (i === sel ? ' sel' : ''); const st = stageOf(p, now);
      b.innerHTML = potArt(p && p.k, st); const lab = document.createElement('small'); lab.textContent = p ? `${t('sill.kind.' + p.k)} · ${t('sill.stage.' + STAGES[st])}` : t('sill.empty'); b.append(lab);
      b.setAttribute('aria-label', lab.textContent); b.setAttribute('aria-pressed', String(i === sel)); b.addEventListener('click', () => { sound.ui(); sel = i; paint(); }); row.append(b);
    });
    const act = $('sl-act'); act.textContent = ''; const p = sel >= 0 ? s.pots[sel] : null, say = (k, extra = '') => { $('sl-msg').textContent = t(k) + extra; };
    const add = (txt, fn, off = false) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = txt; b.disabled = off; b.addEventListener('click', fn); act.append(b); };
    if (sel < 0) say('sill.pick');
    else if (!p) { say('sill.plantwhat'); for (const k of seedsOwned(s)) add(t('sill.seed').replace('{name}', t('sill.kind.' + k)), () => { const r = plant(sill(), sel, k); if (r.ok) { settings.sill = r.sill; persist(); sound.note(72, 'kalimba'); paint(); } }); }
    else if (stageOf(p, now) >= 3) { say('sill.bloom'); add(t('sill.pickit'), () => { const r = pick(sill(), sel, Date.now()); if (!r.ok) return; settings.sill = r.sill; persist(); sound.success(); sel = -1; paint(); $('sl-msg').textContent = t('sill.picked').replace('{name}', t('sill.kind.' + r.kind)); onPick?.(r); }); }
    else { say('sill.growing', ' ' + t('sill.next').replace('{time}', minutesText(untilNext(p, now)))); const ok = canWater(p, now); add(t('sill.water'), () => { const r = water(sill(), sel); if (!r.ok) return; settings.sill = r.sill; persist(); sound.note(79, 'bell'); paint(); }, !ok); if (!ok) $('sl-msg').textContent += ' ' + t('sill.wet'); }
    $('sl-count').textContent = t('sill.count').replace('{n}', totalPicked(s)); 
  }
  $('sl-back').addEventListener('click', () => { sound.ui(); clearInterval(timer); onBack(); });
  return { open() { sel = -1; paint(); show('sill'); sound.ui(); clearInterval(timer); timer = setInterval(() => { if ($('sill').classList.contains('hidden')) { clearInterval(timer); return; } paint(); }, 15000); } };
}
export { KINDS, WATER_GAP };
