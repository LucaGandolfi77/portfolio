/* The cosy radio screen: four stations, a play button, a sleep timer. It plays while you are on this screen and stops when you leave. */
import { STATIONS, TIMERS, createStation, cleanRadio, stationOf } from './radio.js';
import { t } from './strings.js';

export function initRadio({ $, settings, persist, show, sound, onBack, music }) {
  let run = null, to = 0, stopAt = 0;
  const cfg = () => (settings.radio = cleanRadio(settings.radio));
  function paint() {
    const c = cfg(), dial = $('ra-dial'); dial.textContent = '';
    for (const s of STATIONS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (s.id === c.station ? ' on' : ''); b.textContent = t('radio.' + s.id); b.setAttribute('aria-pressed', String(s.id === c.station)); b.addEventListener('click', () => { c.station = s.id; persist(); sound.ui(); const was = !!run; stop(); paint(); if (was) play(); }); dial.append(b); }
    $('ra-on').textContent = run ? t('radio.stop') : t('radio.play'); $('ra-timer').textContent = c.timer ? t('radio.min').replace('{n}', c.timer) : t('radio.off'); $('ra-now').textContent = run ? t('radio.now').replace('{name}', t('radio.' + c.station)) : t('radio.idle');
  }
  function tick() {
    if (!run) return; if (stopAt && Date.now() >= stopAt) { stop(); paint(); return; }
    const r = run.next(); for (const n of r.notes) sound.note(n.midi, n.inst); to = setTimeout(tick, r.wait * 1000);
  }
  function play() {
    const c = cfg(), st = stationOf(c.station); sound.unlock?.(); music?.(0); run = createStation(c.station, Date.now() % 100000); stopAt = c.timer ? Date.now() + c.timer * 60000 : 0;
    if (st.rain) sound.rainLoop(st.rain, true); if (st.purr) sound.purrLoop(true, st.purr); tick();
  }
  function stop() { run = null; clearTimeout(to); sound.rainLoop(0); sound.purrLoop(false); music?.(1); }
  $('ra-on').addEventListener('click', () => { sound.ui(); if (run) stop(); else play(); paint(); });
  $('ra-timer-b').addEventListener('click', () => { const c = cfg(); c.timer = TIMERS[(TIMERS.indexOf(c.timer) + 1) % TIMERS.length]; persist(); sound.ui(); if (run) stopAt = c.timer ? Date.now() + c.timer * 60000 : 0; paint(); });
  $('ra-back').addEventListener('click', () => { sound.ui(); stop(); onBack(); });
  return { open() { paint(); show('radio'); sound.ui(); }, stop };
}
