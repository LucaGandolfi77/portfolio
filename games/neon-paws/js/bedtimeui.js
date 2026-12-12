/* The bedtime screens: a setup card (story, minutes, rain) and a dark reading stage that dims by itself. Tap or Esc to stop. */
import { STORY_IDS, MINUTES, planStory, createBedtime, storyTitleKey } from './bedtime.js';
import { t } from './strings.js';

export function initBedtime({ $, settings, persist, show, sound, onBack, reduce }) {
  let q = null, raf = 0, last = 0, idx = -2, wake = null, baseVol = 0.8, lullT = 0;
  const cfg = () => { settings.bed = settings.bed || { story: 'prologue', minutes: 20, rain: true }; if (!STORY_IDS.includes(settings.bed.story)) settings.bed.story = 'prologue'; if (!MINUTES.includes(settings.bed.minutes)) settings.bed.minutes = 20; return settings.bed; };
  function paintSetup() { const c = cfg(); $('bd-story').textContent = t(storyTitleKey(c.story)); $('bd-min').textContent = c.minutes ? t('bed.min').replace('{n}', c.minutes) : t('bed.storyonly'); $('bd-rain').setAttribute('aria-pressed', String(!!c.rain)); }
  const cycle = (list, v) => list[(list.indexOf(v) + 1) % list.length];
  $('bd-story-b').addEventListener('click', () => { const c = cfg(); c.story = cycle(STORY_IDS, c.story); persist(); sound.ui(); paintSetup(); });
  $('bd-min-b').addEventListener('click', () => { const c = cfg(); c.minutes = cycle(MINUTES, c.minutes); persist(); sound.ui(); paintSetup(); });
  $('bd-rain').addEventListener('click', () => { const c = cfg(); c.rain = !c.rain; persist(); sound.ui(); paintSetup(); });
  $('bd-back').addEventListener('click', () => { sound.ui(); onBack(); });
  $('bd-start').addEventListener('click', start);
  $('bt-stage').addEventListener('click', stop); addEventListener('keydown', (e) => { if (q && (e.code === 'Escape' || e.code === 'Space')) { e.preventDefault(); stop(); } }, true);

  async function start() {
    const c = cfg(); sound.unlock?.(); sound.ui(); q = createBedtime(planStory(c.story, (k) => t(k)), c.minutes); idx = -2; last = 0; lullT = 0; baseVol = settings.volume;
    $('bt-stage').classList.remove('hidden'); $('bt-title').textContent = t(storyTitleKey(c.story)); $('bt-text').textContent = ''; $('bt-credit').textContent = ''; $('bt-end').classList.add('hidden');
    try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; }
    if (c.rain) sound.rainLoop(0.55, true); sound.lullaby();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function loop(now) {
    if (!q) return; const dt = last ? Math.min(0.5, (now - last) / 1000) : 0; last = now; q.step(dt);
    const i = q.index(); if (i !== idx) { idx = i; const b = q.beats[i]; const tx = $('bt-text'); tx.classList.remove('in'); if (b) { tx.textContent = b.text; $('bt-credit').textContent = b.kind === 'quote' ? b.credit : ''; void tx.offsetWidth; if (!reduce()) tx.classList.add('in'); else tx.classList.add('in', 'now'); } else { tx.textContent = ''; $('bt-credit').textContent = ''; } }
    $('bt-dim').style.opacity = String(q.dim()); sound.setVolume(baseVol * q.volume());
    lullT -= dt; if (lullT <= 0 && !q.done) { lullT = 34; sound.lullaby(); }
    $('bt-left').textContent = t('bed.left').replace('{m}', Math.ceil(q.remaining() / 60));
    if (q.done) { $('bt-end').classList.remove('hidden'); $('bt-text').textContent = ''; $('bt-left').textContent = ''; if (!stop.once) { stop.once = true; sound.rainLoop(0); } return; }
    raf = requestAnimationFrame(loop);
  }
  function stop() { if (!q) return; cancelAnimationFrame(raf); q = null; stop.once = false; sound.rainLoop(0); sound.setVolume(settings.volume); try { wake?.release(); } catch { /* none */ } wake = null; $('bt-stage').classList.add('hidden'); paintSetup(); }
  return { open() { paintSetup(); show('bedtime'); sound.ui(); }, stop, get playing() { return !!q; } };
}
