/* Genetic Art — Liquid Glass UI: HUD, panels, dialogs, draw canvas, spectrogram, toasts */
import {
  TYPE_IDS, TYPE_COLORS, TYPE_ART, GENE_LABELS, TRAIT_KEYS, MAX_SEG, GENES, G_RANGE, SPEEDS, STATE_ART
} from './config.js';
import { t, getLang, applyStatic } from './i18n.js';
import { decodeGenome, rowArray, rowEmpty, cellMutated, typeLabel, clamp } from './genome.js';

const $ = (id) => document.getElementById(id);

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const hueCss = (h) => `hsl(${Math.round(h)},85%,60%)`;

let H = {};
let specModel = null;
let specOff = null;
let specCells = [];
let specRaf = 0;
let specVisible = false;

/* ------------------------------------------------------------------ toast */

let toastTimer = 0;
export function toast(msg, tone = '') {
  const box = $('toasts');
  if (!box) return;
  const item = document.createElement('div');
  item.className = 'toast' + (tone ? ' ' + tone : '');
  item.textContent = msg;
  box.appendChild(item);
  while (box.children.length > 4) box.firstElementChild.remove();
  setTimeout(() => {
    item.classList.add('out');
    setTimeout(() => item.remove(), 420);
  }, 4200);
  void toastTimer;
}

/* ------------------------------------------------------------------ dialogs */

function openDialog(dlg) {
  if (!dlg) return;
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute('open', '');
  }
  H.onDialogChange?.(true);
}

function closeDialog(dlg) {
  if (!dlg) return;
  if (dlg.open) dlg.close();
  else dlg.removeAttribute('open');
  H.onDialogChange?.(false);
}

export function dialogOpen() {
  return ['helpDialog', 'drawDialog', 'confirmDialog'].some((id) => $(id)?.open);
}

export function openHelp() { openDialog($('helpDialog')); }

export function confirmReset() {
  return new Promise((resolve) => {
    const dlg = $('confirmDialog');
    if (!dlg) { resolve(true); return; }
    $('confirmTitle').textContent = t('resetTitle');
    $('confirmBody').textContent = t('resetBody');
    const ok = $('confirmOk');
    const cancel = $('confirmCancel');
    ok.textContent = t('resetConfirm');
    cancel.textContent = t('cancel');
    const finish = (value) => {
      ok.onclick = null;
      cancel.onclick = null;
      dlg.oncancel = null;
      dlg.onclick = null;
      closeDialog(dlg);
      resolve(value);
    };
    ok.onclick = () => finish(true);
    cancel.onclick = () => finish(false);
    dlg.oncancel = (event) => { event.preventDefault(); finish(false); };
    dlg.onclick = (event) => { if (event.target === dlg) finish(false); };
    openDialog(dlg);
    cancel.focus();
  });
}

/* ------------------------------------------------------------------ hero & top */

export function renderHero({ hasSave, gen, count }) {
  const btn = $('heroStartBtn');
  const label = $('heroStartLabel');
  if (label) label.textContent = hasSave ? t('continue') : t('start');
  if (btn) btn.setAttribute('aria-label', hasSave ? t('continue') : t('start'));
  const resume = $('heroResume');
  if (resume) resume.textContent = hasSave ? t('heroResume', { g: gen, n: count }) : t('heroNew');
}

export function showHero(visible) {
  const hero = $('heroOverlay');
  if (hero) hero.classList.toggle('hidden', !visible);
  $('hud')?.classList.toggle('hidden', visible);
  document.body.classList.toggle('hero-open', visible);
}

export function renderTop({ gen, count, favs, autopilot, sound, mode }) {
  const stats = $('worldStats');
  if (stats) stats.textContent = t('worldStats', { n: count, f: favs });
  const genLabel = $('genlabel');
  if (genLabel) genLabel.textContent = `${t('generation', { g: gen })} · ${t('individuals', { n: count })}`;
  const soundBtn = $('btn-sound');
  if (soundBtn) {
    soundBtn.classList.toggle('on', !!sound);
    soundBtn.setAttribute('aria-pressed', String(!!sound));
    soundBtn.title = sound ? t('soundOn') : t('soundOff');
    const lbl = soundBtn.querySelector('.lbl');
    if (lbl) lbl.textContent = sound ? t('soundOn') : t('soundOff');
  }
  const autoBtn = $('btn-auto');
  if (autoBtn) {
    autoBtn.classList.toggle('on', !!autopilot);
    autoBtn.setAttribute('aria-pressed', String(!!autopilot));
    autoBtn.title = autopilot ? t('autopilotStop') : t('autopilot');
    const lbl = autoBtn.querySelector('.lbl');
    if (lbl) lbl.textContent = autopilot ? t('autopilotStop') : t('autopilot');
  }
  document.querySelectorAll('.mode-tab[data-mode]').forEach((btn) => {
    const on = btn.dataset.mode === mode;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-selected', String(on));
  });
  $('hud')?.setAttribute('data-mode', mode || 'evo');
}

export function renderOffline(offline) {
  $('offlineBar')?.classList.toggle('hidden', !offline);
}

/* ------------------------------------------------------------------ dock */

export function renderDock({ dock, gen, settings }) {
  const box = $('parentList');
  if (box) {
    if (!dock.length) {
      box.innerHTML = `<p class="dock-hint">${esc(t('parentsHint'))}</p>`;
    } else {
      box.innerHTML = dock.map((ind) => `
        <div class="parent-chip" data-id="${ind.id}">
          <span class="dot" style="background:${hueCss(ind.domHue)};color:${hueCss(ind.domHue)}"></span>
          <span class="p-name">${esc(ind.n)}</span>
          <small>${esc(t('fit'))} ${ind.f.toFixed(2)}</small>
          <button class="chip-x" type="button" data-remove="${ind.id}" aria-label="${esc(t('remove'))}">✕</button>
        </div>`).join('');
      box.querySelectorAll('[data-remove]').forEach((btn) => btn.addEventListener('click', (e) => {
        e.stopPropagation();
        H.removeParent?.(Number(btn.dataset.remove));
      }));
      box.querySelectorAll('.parent-chip').forEach((chip) => chip.addEventListener('click', () => H.removeParent?.(Number(chip.dataset.id))));
    }
  }
  const evolve = $('btn-evolve');
  if (evolve) evolve.disabled = dock.length < 1;
  const dockGen = $('dockGen');
  if (dockGen) dockGen.textContent = t('generation', { g: gen });
  const mut = $('mutSlider'), pop = $('popSlider');
  if (mut) { mut.value = String(Math.round(settings.mutRate * 100)); const v = $('mutVal'); if (v) v.textContent = Math.round(settings.mutRate * 100) + '%'; }
  if (pop) { pop.value = String(settings.pop); const v = $('popVal'); if (v) v.textContent = String(settings.pop); }
}

/* ------------------------------------------------------------------ details */

export function renderDetails(ind, { favs, dock, diorama, mode } = {}) {
  const panel = $('details');
  if (!panel) return;
  if (!ind) {
    panel.classList.add('empty');
    $('dName').textContent = '—';
    $('dSub').textContent = '';
    $('score').textContent = '0.00';
    $('dFeatures').innerHTML = '';
    $('dActions').innerHTML = `<p class="dock-hint">${esc(t('inspectHint'))}</p>`;
    return;
  }
  panel.classList.remove('empty');
  $('dName').textContent = ind.n;
  $('dName').style.color = hueCss(ind.domHue);
  const parentTxt = ind.p.length && ind.p.some((pid) => H.hasIndividual?.(pid)) ? t('childOf', { p: ind.p.join(', #') }) : t('seedOrigin');
  $('dSub').textContent = `${t('generationOf', { g: ind.gen, id: ind.id })} · ${parentTxt}`;
  $('score').textContent = ind.f.toFixed(3);
  $('dFeatures').innerHTML = TRAIT_KEYS.map((key, i) => `
    <div class="fbar"><span>${esc(t(key))}</span><div class="track"><div class="fill" style="width:${Math.round(ind.fe[i] * 100)}%"></div></div></div>`).join('');
  const isFav = favs.includes(ind.id);
  const inDock = dock.includes(ind.id);
  const inDio = diorama.includes(ind.id);
  const hasParents = ind.p.some((pid) => H.hasIndividual?.(pid));
  const actions = [];
  actions.push(`<button class="mini-btn like${isFav ? ' on' : ''}" type="button" data-act="fav" aria-pressed="${isFav}">${esc(isFav ? t('liked') : t('like'))}</button>`);
  actions.push(`<button class="mini-btn nope" type="button" data-act="dislike" aria-label="${esc(t('dislike'))}">${esc(t('dislike'))}</button>`);
  actions.push(`<button class="mini-btn${inDock ? ' on' : ''}" type="button" data-act="parent" aria-pressed="${inDock}">${esc(t('asParent'))}</button>`);
  actions.push(`<button class="mini-btn" type="button" data-act="png">${esc(t('exportPng'))}</button>`);
  actions.push(`<button class="mini-btn" type="button" data-act="svg">${esc(t('exportSvg'))}</button>`);
  actions.push(`<button class="mini-btn" type="button" data-act="link">${esc(t('shareLink'))}</button>`);
  actions.push(`<button class="mini-btn" type="button" data-act="file">${esc(t('genomeFile'))}</button>`);
  actions.push(`<button class="mini-btn" type="button" data-act="import">${esc(t('importFile'))}</button>`);
  if (hasParents) actions.push(`<button class="mini-btn${mode === 'compare' ? ' on' : ''}" type="button" data-act="compare">${esc(t('compare'))}</button>`);
  if (mode === 'compare' || mode === 'detail') actions.push(`<button class="mini-btn" type="button" data-act="back">${esc(t('backToEvo'))}</button>`);
  actions.push(`<button class="mini-btn${inDio ? ' on' : ''}" type="button" data-act="diorama" aria-pressed="${inDio}">${esc(t('addDiorama'))}</button>`);
  actions.push(`<button class="mini-btn" type="button" data-act="see">${esc(t('see3d'))}</button>`);
  $('dActions').innerHTML = actions.join('');
  $('dActions').querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', () => H.onDetailAction?.(btn.dataset.act, ind.id)));
}

/* ------------------------------------------------------------------ spectrogram */

const GENE_LABELS_EN = ['TYPE', 'PAR', 'ANG', 'DIST', 'SIZE', 'CURV', 'HUE', 'SAT', 'LUM', 'PULSE', 'PHASE', 'OPAC'];

function geneColor(row, k) {
  if (k === 0) return TYPE_COLORS[clamp(Math.round(row[0]), 0, 5)];
  if (k === 1) return row[1] < 0 ? '#eafff7' : `hsl(${row[1] * 15},70%,55%)`;
  if (k === 6) return `hsl(${((row[6] % 360) + 360) % 360},80%,60%)`;
  const rng = G_RANGE[k];
  const v = clamp((row[k] - rng[0]) / (rng[1] - rng[0]), 0, 1);
  return `hsl(172,75%,${(14 + v * 52).toFixed(0)}%)`;
}

export function showSpec(child, parentGs) {
  specVisible = !!child;
  const panel = $('specPanel');
  if (!child) { panel?.classList.add('hidden'); cancelAnimationFrame(specRaf); specRaf = 0; return; }
  panel?.classList.remove('hidden');
  const parents = parentGs || [];
  const blocks = [];
  if (parents[0]) blocks.push({ g: parents[0], label: t('parent1'), color: '#9fe8d0' });
  blocks.push({ g: child.g, label: t('child'), color: '#00ffd0', isChild: true });
  if (parents[1]) blocks.push({ g: parents[1], label: t('parent2'), color: '#9fe8d0' });
  const union = new Set();
  for (const b of blocks) for (let i = 0; i < MAX_SEG; i++) if (!rowEmpty(b.g, i)) union.add(i);
  const idxs = [...union].sort((a, b) => a - b);
  const W = 760, labelW = 54, headerH = 24, blockPad = 20, blockH = 17;
  const geneW = Math.floor((W - labelW) / GENES);
  const Hh = headerH + blocks.length * (blockPad + idxs.length * blockH) + 10;
  specOff = document.createElement('canvas');
  specOff.width = W;
  specOff.height = Math.max(130, Hh);
  const x = specOff.getContext('2d');
  x.fillStyle = '#02100c';
  x.fillRect(0, 0, W, specOff.height);
  const labels = getLang() === 'it' ? GENE_LABELS : GENE_LABELS_EN;
  x.fillStyle = '#7fc9b4';
  x.font = '600 11px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif';
  for (let k = 0; k < GENES; k++) x.fillText(labels[k], labelW + k * geneW + 2, 15);
  x.strokeStyle = 'rgba(0,255,208,.10)';
  x.beginPath();
  for (let k = 1; k < GENES; k++) { x.moveTo(labelW + k * geneW, 20); x.lineTo(labelW + k * geneW, specOff.height); }
  x.stroke();
  specCells = [];
  let y = headerH;
  for (const b of blocks) {
    x.fillStyle = b.color;
    x.font = '700 12px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif';
    x.fillText(b.label, labelW + 2, y + 12);
    y += blockPad;
    for (const i of idxs) {
      const active = !rowEmpty(b.g, i);
      x.fillStyle = '#5b9484';
      x.font = '10px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif';
      x.fillText('#' + i, labelW - 34, y + blockH - 4);
      if (active) {
        const row = rowArray(b.g, i);
        for (let k = 0; k < GENES; k++) {
          const cx = labelW + k * geneW;
          const cw = geneW - 2, ch = blockH - 3;
          x.fillStyle = geneColor(row, k);
          x.fillRect(cx + 1, y + 1, cw, ch);
          if (b.isChild && parents.length && cellMutated(row, i, k, parents)) {
            specCells.push({ x: cx + 1, y: y + 1, w: cw, h: ch });
          }
        }
      } else {
        x.fillStyle = 'rgba(40,30,30,0.55)';
        x.fillRect(labelW + 1, y + 1, W - labelW - 2, blockH - 3);
      }
      y += blockH;
    }
  }
  $('specCanvas').width = W;
  $('specCanvas').height = specOff.height;
  const title = $('specTitle');
  if (title) title.textContent = t('specTitle', { name: child.n });
  drawSpecFrame(0);
  cancelAnimationFrame(specRaf);
  const tick = (now) => {
    if (!specVisible || document.hidden) { specRaf = requestAnimationFrame(tick); return; }
    drawSpecFrame(now / 1000);
    specRaf = requestAnimationFrame(tick);
  };
  specRaf = requestAnimationFrame(tick);
}

function drawSpecFrame(t) {
  const cv = $('specCanvas');
  if (!cv || !specOff) return;
  const x = cv.getContext('2d');
  x.clearRect(0, 0, cv.width, cv.height);
  x.drawImage(specOff, 0, 0);
  if (!specCells.length) return;
  const a = 0.5 + 0.5 * Math.sin(t * 5);
  x.fillStyle = `rgba(255,200,87,${0.35 + 0.45 * a})`;
  for (const c of specCells) x.fillRect(c.x, c.y, c.w, c.h);
  x.strokeStyle = `rgba(255,200,87,${0.5 + 0.5 * a})`;
  for (const c of specCells) x.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
}

function hideSpec() {
  specVisible = false;
  cancelAnimationFrame(specRaf);
  specRaf = 0;
  $('specPanel')?.classList.add('hidden');
}

/* ------------------------------------------------------------------ mode state */

export function setModeUI(mode) {
  document.querySelectorAll('.mode-tab[data-mode]').forEach((btn) => {
    const on = btn.dataset.mode === mode;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-selected', String(on));
  });
  $('hud')?.setAttribute('data-mode', mode || 'evo');
  $('bottom')?.classList.toggle('hidden', mode === 'detail');
  if (mode !== 'compare') hideSpec();
}

export function setSheetTab(tab) {
  const target = tab === 'details' ? 'details' : 'dock';
  document.querySelectorAll('.sheet-tab').forEach((btn) => {
    const on = btn.dataset.sheet === target;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-selected', String(on));
  });
  $('hud')?.setAttribute('data-sheet', target);
}

/* ------------------------------------------------------------------ draw canvas */

const draw = { tool: 'orb', strokes: [], hue: 160, size: 9, down: null, cur: null };

function drawStroke(ctx, s) {
  ctx.save();
  ctx.strokeStyle = `hsl(${s.hue},90%,62%)`;
  ctx.fillStyle = `hsl(${s.hue},90%,62%)`;
  ctx.lineWidth = Math.max(2, s.size * 0.5);
  ctx.lineCap = 'round';
  const x2 = s.x2 ?? s.x;
  const y2 = s.y2 ?? s.y;
  if (s.type === 'orb') {
    ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
  } else if (s.type === 'stem') {
    ctx.lineWidth = s.size; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(x2, y2); ctx.stroke();
  } else if (s.type === 'ribbon') {
    ctx.lineWidth = s.size;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    const mx = (s.x + x2) / 2 + (y2 - s.y) * 0.4;
    const my = (s.y + y2) / 2 - (x2 - s.x) * 0.4;
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
  } else if (s.type === 'ring') {
    ctx.lineWidth = Math.max(2, s.size * 0.45);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.size * 0.75, 0, Math.PI * 2); ctx.stroke();
  } else if (s.type === 'crystal') {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - s.size);
    ctx.lineTo(s.x - s.size * 0.7, s.y + s.size);
    ctx.lineTo(s.x + s.size * 0.7, s.y + s.size);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += Math.PI / 5) {
      const r = s.size * (0.75 + 0.25 * Math.sin(a * 3 + s.x * 0.05));
      const px = s.x + Math.cos(a) * r, py = s.y + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function redrawDraw() {
  const cv = $('drawCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#01120c';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.strokeStyle = 'rgba(0,255,208,.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i < cv.width; i += 40) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, cv.height); ctx.stroke(); }
  for (let j = 0; j < cv.height; j += 40) { ctx.beginPath(); ctx.moveTo(0, j); ctx.lineTo(cv.width, j); ctx.stroke(); }
  for (const s of draw.strokes) drawStroke(ctx, s);
  if (draw.cur) drawStroke(ctx, draw.cur);
  const info = $('drawInfo');
  if (info) info.textContent = `${t('shapesCount', { n: draw.strokes.length })} · ${t('drawHint')}`;
}

function initDraw() {
  const cv = $('drawCanvas');
  if (!cv) return;
  document.querySelectorAll('.tool-btn[data-tool]').forEach((btn) => btn.addEventListener('click', () => {
    document.querySelectorAll('.tool-btn[data-tool]').forEach((b) => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
    btn.classList.add('on');
    btn.setAttribute('aria-pressed', 'true');
    draw.tool = btn.dataset.tool;
  }));
  $('drawHue')?.addEventListener('input', (e) => { draw.hue = Number(e.target.value); });
  $('drawSize')?.addEventListener('input', (e) => { draw.size = Number(e.target.value); });
  const pt = (e) => {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (cv.width / r.width), y: (e.clientY - r.top) * (cv.height / r.height) };
  };
  const eraseAt = (p) => {
    const before = draw.strokes.length;
    draw.strokes = draw.strokes.filter((s) => Math.hypot(s.x - p.x, s.y - p.y) > 14 + s.size * 0.6);
    return draw.strokes.length !== before;
  };
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = pt(e);
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
    if (draw.tool === 'eraser') {
      eraseAt(p);
      draw.down = p;
      redrawDraw();
      return;
    }
    draw.down = p;
  });
  cv.addEventListener('pointermove', (e) => {
    if (!draw.down) return;
    const p = pt(e);
    if (draw.tool === 'eraser') {
      eraseAt(p);
      draw.down = p;
      redrawDraw();
      return;
    }
    draw.cur = { type: draw.tool, x: draw.down.x, y: draw.down.y, x2: p.x, y2: p.y, hue: draw.hue, size: draw.size };
    redrawDraw();
  });
  const end = () => {
    if (draw.cur) {
      draw.strokes.push(draw.cur);
      if (draw.strokes.length > MAX_SEG) {
        draw.strokes = draw.strokes.slice(0, MAX_SEG);
        toast(t('shapesCount', { n: MAX_SEG }));
      }
    }
    draw.cur = null;
    draw.down = null;
    redrawDraw();
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  $('drawClear')?.addEventListener('click', () => { draw.strokes = []; draw.cur = null; redrawDraw(); });
  $('drawCancel')?.addEventListener('click', () => closeDialog($('drawDialog')));
  $('drawOk')?.addEventListener('click', () => {
    if (!draw.strokes.length) { toast(t('drawNeed')); return; }
    const strokes = draw.strokes.map((s) => ({ ...s }));
    closeDialog($('drawDialog'));
    H.onDraw?.(strokes);
  });
}

export function openDraw() {
  const dlg = $('drawDialog');
  draw.strokes = [];
  draw.cur = null;
  draw.down = null;
  redrawDraw();
  openDialog(dlg);
}

/* ------------------------------------------------------------------ init */

export function initUI(handlers) {
  H = handlers;
  applyStatic(document);

  // Hero
  $('heroStartBtn')?.addEventListener('click', () => H.onStart?.());
  $('heroHelpBtn')?.addEventListener('click', () => openHelp());

  // Top bar
  $('homeBtn')?.addEventListener('click', () => H.onHome?.());
  document.querySelectorAll('.mode-tab[data-mode]').forEach((btn) => btn.addEventListener('click', () => H.setMode?.(btn.dataset.mode)));
  $('btn-sound')?.addEventListener('click', () => H.toggleSound?.());
  $('btn-auto')?.addEventListener('click', () => H.toggleAutopilot?.());
  $('btn-help')?.addEventListener('click', () => openHelp());
  $('btn-reset')?.addEventListener('click', () => H.resetWorld?.());

  // Dock
  $('btn-evolve')?.addEventListener('click', () => H.evolve?.());
  $('btn-seeds')?.addEventListener('click', () => H.seeds?.());
  $('btn-draw')?.addEventListener('click', () => openDraw());
  $('mutSlider')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    const out = $('mutVal'); if (out) out.textContent = v + '%';
    H.setSetting?.('mutRate', v / 100);
  });
  $('popSlider')?.addEventListener('input', (e) => {
    const v = Number(e.target.value);
    const out = $('popVal'); if (out) out.textContent = String(v);
    H.setSetting?.('pop', v);
  });
  $('dClose')?.addEventListener('click', () => H.deselect?.());

  // Mobile sheet tabs
  document.querySelectorAll('.sheet-tab').forEach((btn) => btn.addEventListener('click', () => setSheetTab(btn.dataset.sheet)));

  // Dialogs
  $('helpClose')?.addEventListener('click', () => closeDialog($('helpDialog')));
  for (const id of ['helpDialog', 'drawDialog']) {
    const dlg = $(id);
    dlg?.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(dlg); });
    dlg?.addEventListener('cancel', () => { H.onDialogChange?.(false); });
    dlg?.addEventListener('close', () => { H.onDialogChange?.(false); });
  }
  $('genomeFile')?.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) H.importFile?.(file);
    e.target.value = '';
  });

  initDraw();
  initKeyboard();
  initTypeFallbacks();
}

function initTypeFallbacks() {
  document.querySelectorAll('img.js-fallback').forEach((img) => {
    const fail = () => {
      img.classList.add('is-broken');
      img.hidden = true;
      const em = img.parentElement?.querySelector('.type-emoji');
      if (em) em.hidden = false;
    };
    img.addEventListener('error', fail, { once: true });
    if (img.complete && img.naturalWidth === 0) fail();
  });
}

function initKeyboard() {
  document.addEventListener('keydown', (e) => {
    const target = e.target;
    const typing = target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
    if (e.key === 'Escape') {
      if (dialogOpen()) return; // native dialog handles cancel
      return;
    }
    if (typing || dialogOpen() || $('heroOverlay')?.classList.contains('hidden') === false) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const onControl = !!(target && target.closest && target.closest('button, a, [role="button"]'));
    const key = e.key.toLowerCase();
    if (['1', '2', '3', '4', '5'].includes(key)) { e.preventDefault(); H.shortcutMode?.(Number(key)); }
    else if (key === 'e') { e.preventDefault(); H.evolve?.(); }
    else if (key === 'd') { e.preventDefault(); openDraw(); }
    else if (e.code === 'Space' && !onControl) { e.preventDefault(); H.toggleAutopilot?.(); }
    else if (key === 'h' || key === '?') { e.preventDefault(); openHelp(); }
  });
}

/* Show a message when WebGL is unavailable. */
export function showWebglFallback() {
  const el = $('stageFallback');
  if (el) {
    el.classList.remove('hidden');
    const p = el.querySelector('p');
    if (p) p.textContent = t('webglUnavailable');
  }
}

/* Called on language change to refresh dynamic texts. */
export function refreshStatic() {
  applyStatic(document);
}

export { STATE_ART, typeLabel, cap };
