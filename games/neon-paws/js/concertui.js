/* The music room screen: a grid to tap, a play button, and a small ovation after a full piece. */
import { STEPS, TRACKS, TEMPOS, DEGREES, cleanPattern, startPattern, cycleCell, tracksOwned, notesAt, activeTracks, createPlayer, NEED_FOR_CONCERT, LOOPS_FOR_CONCERT } from './concert.js';
import { t } from './strings.js';

export function initConcert({ $, settings, persist, show, sound, snapshot, onBack, onConcert }) {
  let player = null, raf = 0, last = 0, now = -1, cheered = false;
  const owned = () => tracksOwned(snapshot() || {}), pat = () => (settings.tune = cleanPattern(settings.tune));
  function paint() {
    const grid = $('cn-grid'), own = owned(), p = pat(); grid.textContent = '';
    for (const tr of TRACKS) {
      const row = document.createElement('div'); row.className = 'cn-row' + (own.includes(tr.id) ? '' : ' locked');
      const lab = document.createElement('span'); lab.className = 'cn-lab'; lab.textContent = own.includes(tr.id) ? t('concert.' + tr.id) : t('concert.locked').replace('{name}', t('npc.' + tr.who + '.name')); row.append(lab);
      for (let s = 0; s < STEPS; s++) { const v = p[tr.id][s], b = document.createElement('button'); b.type = 'button'; b.className = 'cn-cell' + (v >= 0 ? ' on' : '') + (s === now ? ' now' : ''); b.dataset.t = tr.id; b.dataset.s = s; b.disabled = !own.includes(tr.id); b.style.setProperty('--h', v >= 0 ? String(20 + (v / (DEGREES - 1)) * 70) : '0'); b.setAttribute('aria-label', `${t('concert.' + tr.id)} ${s + 1}`); b.setAttribute('aria-pressed', String(v >= 0)); row.append(b); }
      grid.append(row);
    }
    $('cn-tempo').textContent = t('concert.tempo.' + TEMPOS.indexOf(settings.tempo || 90));
    $('cn-play').textContent = player && player.playing ? t('concert.stop') : t('concert.play'); $('cn-msg').textContent = '';
  }
  function mark() { document.querySelectorAll('#cn-grid .cn-cell').forEach((c) => c.classList.toggle('now', Number(c.dataset.s) === now)); }
  $('cn-grid').addEventListener('click', (e) => {
    const c = e.target.closest('.cn-cell'); if (!c || c.disabled) return; settings.tune = cycleCell(pat(), c.dataset.t, Number(c.dataset.s)); persist();
    const v = settings.tune[c.dataset.t][Number(c.dataset.s)]; if (v >= 0) for (const n of notesAt({ [c.dataset.t]: Array.from({ length: STEPS }, (_, i) => (i === Number(c.dataset.s) ? v : -1)) }, [c.dataset.t], Number(c.dataset.s))) sound.note(n.midi, n.inst); else sound.ui();
    paint();
  });
  function loop(ts) {
    if (!player || !player.playing) return; const dt = last ? Math.min(0.2, (ts - last) / 1000) : 0; last = ts;
    for (const s of player.tick(dt)) { now = s; for (const n of notesAt(pat(), owned(), s)) sound.note(n.midi, n.inst); }
    mark();
    if (!cheered && player.loops >= LOOPS_FOR_CONCERT && activeTracks(pat(), owned()) >= NEED_FOR_CONCERT) { cheered = true; const fresh = !settings.concert; settings.concert = (settings.concert || 0) + 1; persist(); sound.success(); $('cn-msg').textContent = t(fresh ? 'concert.first' : 'concert.again'); onConcert?.(fresh); }
    raf = requestAnimationFrame(loop);
  }
  function stop() { if (player) player.stop(); cancelAnimationFrame(raf); raf = 0; now = -1; mark(); $('cn-play').textContent = t('concert.play'); }
  $('cn-play').addEventListener('click', () => { sound.unlock?.(); if (player && player.playing) { stop(); return; } player = createPlayer(settings.tempo || 90); player.start(); cheered = false; last = 0; $('cn-play').textContent = t('concert.stop'); raf = requestAnimationFrame(loop); });
  $('cn-tempo-b').addEventListener('click', () => { const i = TEMPOS.indexOf(settings.tempo || 90); settings.tempo = TEMPOS[(i + 1) % TEMPOS.length]; persist(); if (player) player.bpm = settings.tempo; sound.ui(); $('cn-tempo').textContent = t('concert.tempo.' + TEMPOS.indexOf(settings.tempo)); });
  $('cn-reset').addEventListener('click', () => { settings.tune = startPattern(); persist(); sound.ui(); paint(); });
  $('cn-back').addEventListener('click', () => { sound.ui(); stop(); onBack(); });
  return { open() { settings.tempo = TEMPOS.includes(settings.tempo) ? settings.tempo : 90; paint(); show('concert'); sound.ui(); }, stop };
}
