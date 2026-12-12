/* The "My cat" screen: coat swatches, two sliders (body, fur), two switches, a surprise button. Every change is saved at once
   and shown on the little stage (catview.js) and on the real Pip if the game is already running. */
import { COATS, DEFAULT_LOOK, normalizeLook, randomLook, bodyWord, furWord } from './look.js';
import { createCatView } from './catview.js';
import { HATS, sanitizeName } from './extras.js';
import { icon } from './icons.js';
import { t } from './strings.js';

export function initCloset({ $, settings, persist, show, apply, sound, reduce, owned = () => [] }) {
  let look = normalizeLook(settings.look), view = null, opening = null, then = null;   // then: what "Done" does when the screen was opened to start a new game
  const coats = $('cl-coats');
  function paint() {
    coats.textContent = '';
    for (const c of COATS) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch'; b.style.setProperty('--c', c.hex);
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', t('coat.' + c.id)); b.title = t('coat.' + c.id);
      const on = look.coat === c.hex; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
      b.addEventListener('click', () => { sound.ui(); change({ coat: c.hex }); });
      coats.append(b);
    }
    const custom = document.createElement('label'); custom.className = 'swatch custom'; custom.title = t('closet.custom');
    const inp = document.createElement('input'); inp.type = 'color'; inp.value = look.coat; inp.setAttribute('aria-label', t('closet.custom'));
    const isPreset = COATS.some((c) => c.hex === look.coat); custom.classList.toggle('on', !isPreset); if (!isPreset) custom.style.setProperty('--c', look.coat);
    inp.addEventListener('input', () => change({ coat: inp.value }, true)); inp.addEventListener('change', () => sound.ui());
    custom.append(inp); coats.append(custom);
    $('cl-body').value = look.body; $('cl-fur').value = look.fur;
    $('cl-body').setAttribute('aria-valuetext', t('body.' + bodyWord(look.body))); $('cl-fur').setAttribute('aria-valuetext', t('fur.' + furWord(look.fur)));
    for (const [id, key] of [['cl-stripes', 'stripes'], ['cl-marks', 'marks']]) { const b = $(id); b.setAttribute('aria-pressed', String(look[key])); b.querySelector('b').textContent = t(look[key] ? 'set.on' : 'set.off'); }
  }
  const hatBox = $('cl-hats');
  function paintHats() {
    hatBox.textContent = ''; const own = owned(); if (settings.hat && !own.includes(settings.hat)) settings.hat = null;
    for (const id of [null, ...own]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch hat' + (id ? '' : ' none'); if (id) b.style.setProperty('--c', HATS[id].color);
      const label = t('hat.' + (id || 'none')); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', label); b.title = label;
      const on = (settings.hat || null) === id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
      b.addEventListener('click', () => { sound.ui(); settings.hat = id; persist(); view?.setHat(id); apply(look); paintHats(); });
      hatBox.append(b);
    }
    $('cl-hats-more').classList.toggle('hidden', own.length >= Object.keys(HATS).length);
  }
  $('cl-name').addEventListener('input', () => { const v = sanitizeName($('cl-name').value); settings.name = v; persist(); });
  function change(part, keepSwatches = false) {
    look = normalizeLook({ ...look, ...part }); settings.look = look; persist(); view?.setLook(look); apply(look);
    if (keepSwatches) { $('cl-body').value = look.body; } else paint();
  }
  $('cl-body').addEventListener('input', () => change({ body: Number($('cl-body').value) }, true));
  $('cl-fur').addEventListener('input', () => change({ fur: Number($('cl-fur').value) }, true));
  for (const [id, key] of [['cl-stripes', 'stripes'], ['cl-marks', 'marks']]) $(id).addEventListener('click', () => { sound.ui(); change({ [key]: !look[key] }); });
  $('cl-random').addEventListener('click', () => { sound.ui(); change(randomLook()); sound.hello?.(); });
  $('cl-reset').addEventListener('click', () => { sound.ui(); change({ ...DEFAULT_LOOK }); });
  $('cl-meow').innerHTML = icon('cat'); $('cl-meow').addEventListener('click', () => { sound.meow(); view?.meow(); });
  $('cl-done').addEventListener('click', () => { sound.ui(); close(true); });
  $('cl-back').addEventListener('click', () => { sound.ui(); close(false); });
  coats.addEventListener('keydown', (e) => {                                                    // arrow keys move through the swatches like any radio group
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const list = [...coats.querySelectorAll('.swatch:not(.custom)')], i = Math.max(0, list.findIndex((b) => b.getAttribute('aria-checked') === 'true')), n = (i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + list.length) % list.length;
    e.preventDefault(); list[n].click(); coats.querySelectorAll('.swatch:not(.custom)')[n]?.focus();
  });
  async function open(opts = {}) {
    then = typeof opts.start === 'function' ? opts.start : null;
    $('cl-done').textContent = t(then ? 'closet.start' : 'closet.done'); $('cl-back').classList.toggle('hidden', !then);
    show('closet'); paint(); paintHats(); $('cl-name').value = settings.name || '';
    if (!opening) opening = createCatView($('cat-view'), { reduce }).then((v) => { view = v; v.setLook(look); v.setHat(settings.hat); return v; }).catch(() => null);
    const v = await opening; if (v && !$('closet').classList.contains('hidden')) { v.setLook(look); v.setHat(settings.hat); v.start(); }
  }
  function close(go) { view?.stop(); const f = go ? then : null; then = null; $('cl-back').classList.add('hidden'); if (f) f(); else show('title'); }
  return { open, close, repaint: paint, get look() { return look; } };
}
