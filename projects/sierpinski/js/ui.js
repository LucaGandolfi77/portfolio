/* Fractal Observatory — glass sheet, controls, presets and accessible dialogs */
import { FORMS, PRESETS } from './config.js';
import { maxDepthFor } from './fractal.js';
import { t, getLang, applyStatic } from './i18n.js';
import { profile } from './storage.js';

const $ = id => document.getElementById(id);
let H = {};
let tab = 'forms';
let lastHud = '';
let lastFocus = null;
let modalKeyHandler = null;

export function formName(form) {
  return (form && form.names && form.names[getLang()]) || (form && form.name) || '';
}

export function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function focusable(container) {
  return Array.from(container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
    .filter(el => !el.disabled && !el.hidden && el.getClientRects().length > 0);
}

export function closeModal(restore = true) {
  const modal = $('modal');
  if (!modal || modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  document.documentElement.classList.remove('fo-modal-open');
  if (modalKeyHandler) {
    document.removeEventListener('keydown', modalKeyHandler);
    modalKeyHandler = null;
  }
  if (restore && lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  lastFocus = null;
}

export function modal(title, html, actions) {
  const box = $('modal') && $('modal').querySelector('.modal-box');
  const titleEl = $('modalTitle'), bodyEl = $('modalBody'), bar = $('modalActions');
  if (!box || !titleEl || !bodyEl || !bar) return;
  lastFocus = document.activeElement;
  titleEl.textContent = title;
  bodyEl.innerHTML = html || '';
  bar.innerHTML = '';
  let settled = false;
  const finish = (fn) => {
    if (settled) return;
    settled = true;
    closeModal(true);
    if (typeof fn === 'function') fn();
  };
  const list = actions && actions.length ? actions : [{ label: t('ok'), primary: true }];
  list.forEach((action, index) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ' + (action.primary ? 'primary' : 'ghost');
    b.textContent = action.label;
    b.addEventListener('click', () => finish(action.fn));
    bar.appendChild(b);
    if (index === 0) setTimeout(() => b.focus(), 0);
  });
  $('modal').classList.remove('hidden');
  document.documentElement.classList.add('fo-modal-open');
  if (!list.length) box.focus();
  modalKeyHandler = (event) => {
    if (event.key === 'Escape') { event.preventDefault(); finish(null); return; }
    if (event.key !== 'Tab') return;
    const items = focusable(box);
    if (!items.length) { event.preventDefault(); box.focus(); return; }
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', modalKeyHandler);
}

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function setTab(next) {
  tab = next;
  document.querySelectorAll('.stab').forEach(b => {
    const active = b.dataset.stab === next;
    b.classList.toggle('on', active);
    b.setAttribute('aria-selected', String(active));
    b.tabIndex = active ? 0 : -1;
  });
  document.querySelectorAll('.stab-panel').forEach(p => p.classList.toggle('hidden', p.id !== 'panel-' + next));
}

export function renderForms(current) {
  const box = $('formTabs');
  if (!box) return;
  box.innerHTML = FORMS.map(f =>
    `<button type="button" class="ftab ${f.id === current ? 'active' : ''}" data-form="${f.id}" aria-pressed="${f.id === current}">
      <span class="sw" style="background:${f.color}"></span><span aria-hidden="true">${f.icon}</span><span>${esc(formName(f))}</span>
    </button>`).join('');
  box.querySelectorAll('[data-form]').forEach(b => { b.onclick = () => H.setForm(b.dataset.form); });
}

export function renderParams(form, params) {
  const box = $('paramsBox');
  if (!box) return;
  box.innerHTML = '';
  let changed = false;
  form.params.forEach(p => {
    const label = p[getLang()] || p.en || p.k;
    const maxDepth = p.k === 'depth' ? maxDepthFor(form.id) : null;
    const max = maxDepth != null ? Math.min(p.max, maxDepth) : p.max;
    let val = params[p.k] ?? p.val;
    if (val > max) { val = max; params[p.k] = max; changed = true; }
    const id = 'param-' + p.k;
    const row = document.createElement('div');
    row.className = 'prow';
    row.innerHTML = `<label for="${id}">${esc(label)}</label>
      <input type="range" id="${id}" min="${p.min}" max="${max}" step="${p.step}" value="${val}" aria-label="${esc(label)}">
      <span class="pv" id="pv-${p.k}">${val}</span>`;
    const input = row.querySelector('input'), out = row.querySelector('.pv');
    input.oninput = () => {
      params[p.k] = +input.value;
      out.textContent = input.value;
      input.setAttribute('aria-valuetext', input.value);
      H.onParam();
    };
    box.appendChild(row);
  });
  (form.flags || []).forEach(flag => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tgl' + (params[flag] ? ' on' : '');
    b.setAttribute('aria-pressed', String(!!params[flag]));
    b.innerHTML = `<span class="led" aria-hidden="true"></span><span>${esc(t(flag))}</span>`;
    b.onclick = () => {
      params[flag] = !params[flag];
      b.classList.toggle('on', params[flag]);
      b.setAttribute('aria-pressed', String(!!params[flag]));
      H.onParam();
    };
    box.appendChild(b);
  });
  if (changed) H.onParam();
}

export function renderStyle(settings, palettes) {
  const pal = $('palRow');
  if (pal) {
    const lang = getLang();
    pal.innerHTML = Object.entries(palettes).map(([id, def]) => {
      const label = def[lang] || def.en || id;
      const on = id === settings.palette;
      return `<button type="button" class="pal ${on ? 'active' : ''}" data-pal="${id}" aria-pressed="${on}" aria-label="${esc(label)}" title="${esc(label)}" style="background:linear-gradient(135deg,${def.fn(0, 8)},${def.fn(4, 8)},${def.fn(8, 8)})"></button>`;
    }).join('');
    pal.querySelectorAll('[data-pal]').forEach(b => {
      b.onclick = () => { H.setPalette(b.dataset.pal); renderStyle(H.settings(), palettes); };
    });
  }

  const quality = $('qualitySel');
  if (quality) {
    quality.value = settings.quality || 'auto';
    quality.onchange = () => H.setSetting({ quality: quality.value });
  }

  const bindToggle = (id, key) => {
    const el = $(id);
    if (!el) return;
    const on = !!settings[key];
    el.classList.toggle('on', on);
    el.setAttribute('aria-pressed', String(on));
    el.onclick = () => {
      const next = !el.classList.contains('on');
      el.classList.toggle('on', next);
      el.setAttribute('aria-pressed', String(next));
      H.setSetting({ [key]: next });
    };
  };
  bindToggle('spinBtn', 'spin');
  bindToggle('revealBtn', 'reveal');

  const sym = $('symRange'), symVal = $('symVal');
  if (sym) {
    sym.value = settings.symmetry || 1;
    if (symVal) symVal.textContent = '×' + sym.value;
    sym.oninput = () => {
      H.setSetting({ symmetry: +sym.value });
      if (symVal) symVal.textContent = '×' + sym.value;
    };
  }
  const glow = $('glowRange'), glowVal = $('glowVal');
  if (glow) {
    glow.value = settings.glow || 0;
    if (glowVal) glowVal.textContent = glow.value;
    glow.oninput = () => {
      H.setSetting({ glow: +glow.value });
      if (glowVal) glowVal.textContent = glow.value;
    };
  }
  const blend = $('blendSel');
  if (blend) { blend.value = settings.blend || 'lighter'; blend.onchange = () => H.setSetting({ blend: blend.value }); }
  const bg = $('bgSel');
  if (bg) { bg.value = settings.bg || 'stars'; bg.onchange = () => H.setSetting({ bg: bg.value }); }
}

export function renderPresets(current) {
  const box = $('presetChips');
  if (!box) return;
  const lang = getLang();
  const items = PRESETS.map(p => ({ ...p, label: p[lang] || p.en }))
    .concat(profile.custom.map(c => ({ ...c, label: c.name })));
  box.innerHTML = items.map(p =>
    `<button type="button" class="chip ${p.id === current ? 'on' : ''}" data-preset="${esc(p.id)}" aria-pressed="${p.id === current}">${esc(p.label)}</button>`).join('');
  box.querySelectorAll('[data-preset]').forEach(b => { b.onclick = () => H.applyPreset(b.dataset.preset); });
}

export function renderFavorites() {
  const box = $('favChips');
  if (!box) return;
  if (!profile.favorites.length) {
    box.innerHTML = `<span class="hint">${esc(t('favEmpty'))}</span>`;
    return;
  }
  box.innerHTML = profile.favorites.map(id => {
    const f = FORMS.find(x => x.id === id);
    const label = f ? `${f.icon} ${formName(f)}` : id;
    return `<button type="button" class="chip" data-fav="${esc(id)}">${esc(label)}</button>`;
  }).join('');
  box.querySelectorAll('[data-fav]').forEach(b => { b.onclick = () => H.applyPreset(b.dataset.fav); });
}

export function updateHUD(s) {
  const el = $('hud');
  if (!el) return;
  const locale = getLang() === 'it' ? 'it-IT' : 'en-US';
  const elems = Number(s.elems || 0).toLocaleString(locale);
  const fpsText = s.fps ? String(s.fps) : '—';
  const text = `${t('fps')} ${fpsText} · ${elems} ${t(s.chaos ? 'points' : 'elems')}` +
    ` · ${t('zoom')} ${Number(s.zoom || 1).toFixed(2)}× · ${t('rot')} ${Math.round((Number(s.rot) || 0) * 180 / Math.PI)}°`;
  if (text !== lastHud) {
    lastHud = text;
    el.textContent = text;
  }
}

export function setPauseState(paused, enabled) {
  const btn = $('pauseBtn');
  if (!btn) return;
  btn.hidden = !enabled;
  btn.disabled = !enabled;
  btn.textContent = t(paused ? 'resumeChaos' : 'pauseChaos');
  btn.classList.toggle('on', !!paused);
  btn.setAttribute('aria-pressed', String(!!paused));
}

export function initUI(handlers) {
  H = handlers;
  applyStatic(document);
  setTab('forms');

  document.querySelectorAll('.stab').forEach(b => { b.onclick = () => setTab(b.dataset.stab); });
  const tablist = document.querySelector('.stab-row');
  if (tablist) {
    tablist.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const tabs = [...tablist.querySelectorAll('.stab')];
      const idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      let next = idx;
      if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else next = tabs.length - 1;
      tabs[next].focus();
      setTab(tabs[next].dataset.stab);
    });
  }

  const bind = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  bind('randomBtn', H.randomize);
  bind('saveBtn', H.savePreset);
  bind('favBtn', H.toggleFavorite);
  bind('resetCamBtn', H.resetCamera);
  bind('pngBtn', H.exportPng);
  bind('svgBtn', H.exportSvg);
  bind('copyBtn', H.copyLink);
  bind('langBtn', H.lang);
  bind('sheetHandle', H.toggleSheet);
  bind('resetSettingsBtn', H.resetSettings);
  bind('pauseBtn', H.togglePause);
  bind('howBtn', () => modal(t('how'), `<p>${esc(t('howText'))}</p>`, [{ label: t('ok'), primary: true }]));

  const modalEl = $('modal');
  if (modalEl) {
    modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModal(); });
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const m = $('modal');
      if (m && !m.classList.contains('hidden')) { e.preventDefault(); closeModal(); }
      return;
    }
    const target = e.target;
    const tag = target && target.tagName ? target.tagName : '';
    if (/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(tag) || (target && target.isContentEditable)) return;
    const key = e.key.toLowerCase();
    if (key === 'r') { e.preventDefault(); H.resetCamera(); }
    else if (e.key === ' ') { e.preventDefault(); H.toggleSpin(); }
  });

  window.addEventListener('fractal:langchange', () => {
    applyStatic(document);
    lastHud = '';
    H.renderAll();
  });
}

export const ui = {
  initUI, toast, modal, closeModal, setTab, renderForms, renderParams, renderStyle,
  renderPresets, renderFavorites, updateHUD, setPauseState, esc, formName
};
