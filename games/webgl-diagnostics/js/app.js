/* GPU Lab — UI controller + report.
 * Wires capability detection, the Blender showcase, the GPU benchmark and
 * local history. No network requests except the page's own assets.
 */

import { collectCapabilities, getWebGPUInfo, getDeviceInfo, fmtInt, fmtBytes, estimateRefreshRate } from './info.js';
import { runBenchmark, QUALITY, PROBE, tierForScore } from './benchmark.js';

const VERSION = '0.2.0';
const HISTORY_KEY = 'webgl-diagnostics-history-v1';
const LAST_BENCH_KEY = 'webgl-diagnostics-last-bench-v1';
const QUALITY_KEY = 'webgl-diagnostics-quality-v1';

const $ = (id) => document.getElementById(id);
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  caps: null,
  webgpu: null,
  device: null,
  showcase: null,
  history: [],
  quality: 'standard',
  running: false,
  lastBench: null,
  report: '',
};

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function fmtDate(ts, { time = true } = {}) {
  if (!ts) return '—';
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('it-IT', {
    day: '2-digit', month: 'short',
    ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

function fmtShortTime(ts) {
  if (!ts) return '—';
  const date = new Date(ts);
  return date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

function loadHistory() {
  try {
    const values = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (!Array.isArray(values)) return [];
    return values
      .filter((entry) => entry && Number.isFinite(entry.score))
      .slice(-24);
  } catch {
    return [];
  }
}

function saveHistory() {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history.slice(-24))); } catch { /* storage disabled */ }
}

function loadLastBench() {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_BENCH_KEY) || 'null');
    if (!value || !Number.isFinite(value.score) || !value.fill || !value.texture || !value.geometry) return null;
    return value;
  } catch {
    return null;
  }
}

function saveLastBench(result) {
  try { localStorage.setItem(LAST_BENCH_KEY, JSON.stringify(result)); } catch { /* storage disabled */ }
}

function validQuality(value) {
  return value === 'quick' || value === 'standard' || value === 'deep';
}

const KNOWN_REFRESH = new Set([60, 75, 90, 100, 120, 144, 165, 180, 240, 360]);
let refreshRetry = false;

async function ensureRefresh() {
  if (refreshRetry || state.running || !state.showcase || !state.device) return;
  const hz = state.device.refresh;
  if (hz && KNOWN_REFRESH.has(hz)) return;
  refreshRetry = true;
  const wasPaused = state.showcase.stats.paused;
  if (!wasPaused) state.showcase.pause();
  const measured = await estimateRefreshRate(700);
  if (!wasPaused && !state.running) state.showcase.resume();
  if (measured) {
    state.device.refresh = measured;
    renderDevice();
    log(`Refresh misurato con renderer in pausa: ${measured} Hz`, 'dim');
  }
  if (!measured || !KNOWN_REFRESH.has(measured)) refreshRetry = false;
}

/* ── logging / toast ─────────────────────────────────────────── */
function log(message, level = 'dim') {
  const box = $('log');
  if (!box) return;
  const line = document.createElement('div');
  line.className = `log-line ${level}`;
  const time = document.createElement('time');
  time.textContent = new Date().toLocaleTimeString('it-IT', { hour12: false });
  const text = document.createElement('span');
  text.textContent = message;
  line.append(time, text);
  box.append(line);
  while (box.children.length > 180) box.firstElementChild?.remove();
  box.scrollTop = box.scrollHeight;
}

function toast(message, kind = 'ok') {
  const wrap = $('toast-wrap');
  if (!wrap) return;
  const item = document.createElement('div');
  item.className = `toast ${kind}`;
  item.textContent = message;
  wrap.append(item);
  requestAnimationFrame(() => item.classList.add('in'));
  setTimeout(() => {
    item.classList.remove('in');
    setTimeout(() => item.remove(), 320);
  }, 3400);
}

/* ── clipboard / files ──────────────────────────────────────── */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* fall through */ }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '-1000px';
  area.style.opacity = '0';
  document.body.append(area);
  area.focus();
  area.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { area.remove(); }
}

function showCopyFallback(text, title = 'Copia manuale') {
  document.querySelector('.copy-modal')?.remove();
  const overlay = document.createElement('div');
  overlay.className = 'copy-modal';
  overlay.innerHTML = `
    <div class="copy-dialog" role="dialog" aria-modal="true" aria-label="Copia manuale">
      <div class="card-head">
        <div><span class="card-kicker">Appunti bloccati</span><h2>${esc(title)}</h2></div>
        <button class="icon-text-btn" type="button" data-close>Chiudi</button>
      </div>
      <p>Il browser non ha concesso la scrittura automatica negli appunti. Seleziona il testo qui sotto e copia con <code>Ctrl+C</code> / <code>⌘C</code>.</p>
      <textarea readonly aria-label="Testo da copiare" spellcheck="false"></textarea>
      <div class="copy-actions">
        <button class="btn" type="button" data-select>Copia di nuovo</button>
        <button class="btn btn-primary" type="button" data-close>Chiudi</button>
      </div>
    </div>`;
  const area = overlay.querySelector('textarea');
  area.value = text;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  document.body.append(overlay);
  const close = () => {
    overlay.remove();
    document.body.style.overflow = previousOverflow;
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (event) => { if (event.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
  overlay.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', close));
  overlay.querySelector('[data-select]').addEventListener('click', () => {
    area.focus();
    area.select();
    area.scrollTop = 0;
    try { document.execCommand('copy'); } catch { /* selection is the fallback */ }
  });
  requestAnimationFrame(() => {
    area.focus();
    area.select();
    area.scrollTop = 0;
  });
}

function buildReport() {
  const caps = state.caps;
  return {
    app: {
      id: 'webgl-diagnostics',
      name: 'GPU Lab — WebGL Diagnostics & Benchmark',
      version: VERSION,
      generatedAt: new Date().toISOString(),
      url: location.href,
      language: document.documentElement.lang,
    },
    capabilities: caps ? {
      available: caps.available,
      webgl1: caps.webgl1,
      webgl2: caps.webgl2,
      contextType: caps.contextType,
      version: caps.version,
      glsl: caps.glsl,
      vendor: caps.vendor,
      renderer: caps.renderer,
      unmaskedVendor: caps.unmaskedVendor,
      unmaskedRenderer: caps.unmaskedRenderer,
      bestRenderer: caps.bestRenderer,
      gpuFamily: caps.gpuFamily,
      software: caps.software,
      maxAnisotropy: caps.maxAnisotropy,
      attributes: caps.attrs,
      generatedAt: caps.generatedAt,
      limits: caps.limits,
      features: caps.features,
      extensions: caps.extensions,
    } : null,
    webgpu: state.webgpu,
    device: state.device,
    showcase: state.showcase?.info ?? null,
    benchmark: state.lastBench,
    history: state.history.slice(-12),
    notes: [
      'Scores are relative to the GPU Lab workload and resolution; they are not an FPS estimate.',
      'readPixels is used to force GPU completion before every timing sample.',
      'No benchmark data leaves the browser.',
    ],
  };
}

function renderReport() {
  if (!state.caps) return;
  const report = buildReport();
  const json = JSON.stringify(report, null, 2);
  state.report = json;
  const pre = $('report-json');
  if (pre) pre.textContent = json;
  const size = $('report-size');
  if (size) size.textContent = `~${fmtBytes(new Blob([json]).size)}`;
}

function summaryText() {
  const caps = state.caps;
  const bench = state.lastBench;
  const lines = [
    'GPU Lab — WebGL Diagnostics & Benchmark',
    `GPU: ${caps?.bestRenderer || 'sconosciuta'}`,
    `Backend: ${caps?.webgl2 ? 'WebGL 2' : caps?.available ? 'WebGL 1' : 'nessun WebGL'}${state.webgpu?.available ? ' + WebGPU' : ''}`,
    `Famiglia: ${caps?.gpuFamily || '—'}${caps?.software ? ' (software)' : ''}`,
  ];
  if (bench) {
    lines.push(
      `Benchmark: ${bench.score} (${bench.tier.label}) · ${bench.backend} · ${bench.width}×${bench.height}`,
      `  Fill: ${bench.fill.mpix.toFixed(1)} MPix/s · Texture: ${bench.texture.gtexel.toFixed(2)} GTexel/s · Geometria: ${bench.geometry.mtri.toFixed(0)} MTri/s · Compile: ${bench.compile.ms == null ? 'n/d' : bench.compile.ms.toFixed(1) + ' ms'}`,
    );
  }
  lines.push(
    `Estensioni WebGL: ${caps?.extensions?.length ?? 0}`,
    'Incolla questo report in una issue o allegalo a un bug report.',
    `Generated: ${new Date().toISOString()}`,
    location.href,
  );
  return lines.join('\n');
}

/* ── capability rendering ─────────────────────────────────────── */
function specRow(label, value, tone = '', mono = true) {
  return `<div class="spec-row"><span>${esc(label)}</span><b class="${mono ? 'mono' : ''} ${tone}">${esc(value)}</b></div>`;
}

function updateHeadStatus() {
  const chip = $('head-status');
  if (!chip) return;
  const text = chip.querySelector('span');
  const caps = state.caps;
  chip.classList.remove('warn', 'bad');
  if (!caps?.available) {
    chip.classList.add('bad');
    if (text) text.textContent = 'WebGL assente';
    return;
  }
  if (caps.software) {
    chip.classList.add('warn');
    if (text) text.textContent = 'Renderer software';
    return;
  }
  if (text) text.textContent = `${caps.webgl2 ? 'WebGL 2' : 'WebGL 1'} · ${caps.gpuFamily}`;
}

function renderCaps() {
  const caps = state.caps;
  if (!caps) return;

  if ($('quick-backend')) $('quick-backend').textContent = caps.available ? (caps.webgl2 ? 'WebGL 2' : 'WebGL 1') : '—';
  if ($('quick-gpu')) {
    $('quick-gpu').textContent = caps.available ? caps.gpuFamily : '—';
    $('quick-gpu').title = caps.bestRenderer || '';
  }
  if ($('quick-ext')) $('quick-ext').textContent = caps.available ? `${caps.extensions.length}` : '—';
  if ($('quick-ext')) $('quick-ext').title = 'Estensioni WebGL supportate';

  if ($('strip-webgl')) $('strip-webgl').textContent = caps.available ? (caps.webgl2 ? 'WebGL 2' : 'WebGL 1') : 'WebGL';
  if ($('strip-version')) $('strip-version').textContent = caps.available ? caps.version.replace(/^WebGL\s*/i, '').slice(0, 42) : 'non disponibile';
  if ($('strip-renderer')) $('strip-renderer').textContent = caps.available ? caps.gpuFamily : 'Renderer';
  if ($('strip-gpu')) {
    $('strip-gpu').textContent = caps.available ? caps.shortRenderer : 'nessun contesto WebGL';
    $('strip-gpu').title = caps.bestRenderer || '';
  }
  if ($('strip-accel')) $('strip-accel').textContent = caps.available ? (caps.software ? 'Software' : 'Accelerata') : 'Assente';
  if ($('strip-soft')) $('strip-soft').textContent = caps.available
    ? (caps.software ? 'fallback del browser' : (caps.webgl2 ? 'WebGL 2 attivo' : 'WebGL 1 attivo'))
    : 'controlla il browser';
  $('strip-gpu-dot')?.classList.remove('ok', 'warn', 'bad');
  $('strip-gpu-dot')?.classList.add(caps.available ? (caps.software ? 'warn' : 'ok') : 'bad');
  $('strip-soft-dot')?.classList.remove('ok', 'warn', 'bad');
  $('strip-soft-dot')?.classList.add(caps.available ? (caps.software ? 'warn' : 'ok') : 'bad');

  const backendRows = [];
  backendRows.push(specRow('WebGL', caps.webgl1 ? 'Disponibile' : 'Non disponibile', caps.webgl1 ? 'good' : 'bad'));
  backendRows.push(specRow('WebGL 2', caps.webgl2 ? 'Disponibile' : 'Non disponibile', caps.webgl2 ? 'good' : 'bad'));
  if (caps.available) {
    backendRows.push(specRow('Contesto attivo', caps.contextType === 'webgl2' ? 'WebGL 2' : 'WebGL 1'));
    backendRows.push(specRow('Versione', caps.version));
    backendRows.push(specRow('GLSL', caps.glsl));
    backendRows.push(specRow('Vendor', caps.vendor));
    backendRows.push(specRow('Renderer', caps.renderer));
    backendRows.push(specRow('GPU non mascherata', caps.unmaskedRenderer || 'non esposta', caps.unmaskedRenderer ? '' : 'muted'));
    backendRows.push(specRow('Vendor non mascherato', caps.unmaskedVendor || 'non esposto', caps.unmaskedVendor ? '' : 'muted'));
    backendRows.push(specRow('Famiglia', caps.gpuFamily));
    const attrs = caps.attrs || {};
    const attrText = [
      attrs.alpha !== undefined ? `alpha:${attrs.alpha}` : '',
      attrs.antialias !== undefined ? `aa:${attrs.antialias}` : '',
      attrs.depth !== undefined ? `depth:${attrs.depth}` : '',
      attrs.stencil !== undefined ? `stencil:${attrs.stencil}` : '',
      attrs.powerPreference ? `power:${attrs.powerPreference}` : '',
    ].filter(Boolean).join(' · ');
    backendRows.push(specRow('Attributi contesto', attrText || 'non esposti'));
    backendRows.push(specRow('Renderer software', caps.software ? 'Sì' : 'No', caps.software ? 'warn' : 'good'));
  } else {
    backendRows.push(specRow('Suggerimento', 'Abilita l’accelerazione hardware o prova un altro browser', 'warn', false));
  }
  $('backend-specs').innerHTML = backendRows.join('');

  const limitsBox = $('limits-grid');
  if (limitsBox) {
    limitsBox.innerHTML = caps.limits.length
      ? caps.limits.map((limit) => `<div class="limit-item"><span>${esc(limit.label)}</span><b>${esc(limit.value)}</b></div>`).join('')
      : '<p class="loading-note">Nessun limite leggibile: WebGL non è disponibile.</p>';
  }

  renderFeatures();

  const list = $('ext-list');
  if (list) {
    list.innerHTML = '';
    if (caps.extensions.length) {
      for (const name of caps.extensions) {
        const chip = document.createElement('span');
        chip.className = 'ext-chip';
        chip.textContent = name;
        chip.dataset.name = name.toLowerCase();
        chip.title = name;
        list.append(chip);
      }
    } else {
      const note = document.createElement('p');
      note.className = 'loading-note';
      note.textContent = 'Nessuna estensione disponibile (WebGL assente).';
      list.append(note);
    }
  }
  if ($('ext-count')) $('ext-count').textContent = String(caps.extensions.length);
  filterExtensions();

  const runnable = caps.available;
  for (const id of ['btn-run-main', 'btn-run-hero', 'btn-run-bench']) {
    const button = $(id);
    if (button) {
      button.disabled = !runnable;
      button.title = runnable ? '' : 'WebGL non disponibile: il benchmark non può partire.';
    }
  }
  updateHeadStatus();
}

function renderFeatures() {
  const box = $('features-grid');
  const caps = state.caps;
  if (!box || !caps) return;
  const rows = (caps.features || []).map((feature) => {
    let ok = feature.ok;
    let detail = feature.detail;
    if (feature.id === 'webgpu') {
      if (state.webgpu) {
        ok = !!state.webgpu.available;
        detail = ok ? 'Adapter pronto' : 'Non disponibile';
      } else {
        ok = false;
        detail = 'Verifica…';
      }
    }
    return `<div class="feature-row">
      <span class="feature-mark ${ok ? 'ok' : 'no'}" aria-hidden="true">${ok ? '✓' : '×'}</span>
      <span class="feature-name">${esc(feature.label)}</span>
      <span class="feature-detail" title="${esc(detail)}">${esc(detail)}</span>
    </div>`;
  });
  box.innerHTML = rows.length ? rows.join('') : '<p class="loading-note">WebGL non disponibile.</p>';
}

function renderWebGPU() {
  const box = $('webgpu-body');
  if (!box) return;
  const gpu = state.webgpu;
  if (!gpu) {
    box.innerHTML = '<p class="loading-note">Verifica adapter…</p>';
    return;
  }
  if (!gpu.available) {
    box.innerHTML = `
      <span class="gpu-badge off">Non disponibile</span>
      <p class="fineprint">${esc(gpu.reason || 'WebGPU non esposto da questo browser.')}</p>
      <p class="fineprint">WebGPU è indipendente da WebGL: il benchmark e la diagnostica WebGL restano validi.</p>
    `;
    renderFeatures();
    return;
  }
  const info = gpu.info || {};
  const rows = [
    specRow('Vendor', info.vendor || '—'),
    specRow('Architettura', info.architecture || '—'),
    specRow('Device', info.device || '—'),
    specRow('Descrizione', info.description || '—'),
    specRow('Feature', String(gpu.features.length)),
    specRow('Texture 2D max', fmtInt(gpu.limits.maxTextureDimension2D)),
    specRow('Buffer max', fmtBytes(gpu.limits.maxBufferSize)),
    specRow('Storage max', fmtBytes(gpu.limits.maxStorageBufferBindingSize)),
    specRow('Compute workgroup', gpu.limits.maxComputeWorkgroupSizeX ? `${fmtInt(gpu.limits.maxComputeWorkgroupSizeX)}` : '—'),
  ];
  box.innerHTML = `
    <span class="gpu-badge">● Adapter disponibile</span>
    <div class="spec-list compact">${rows.join('')}</div>
    ${gpu.features.length ? `<div class="gpu-feature-chips">${gpu.features.slice(0, 50).map((f) => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
  `;
  renderFeatures();
}

function renderDevice() {
  const box = $('device-specs');
  if (!box || !state.device) return;
  const d = state.device;
  const rows = [
    specRow('Browser', d.browser),
    specRow('Sistema', d.os),
    specRow('Piattaforma', d.platform),
    specRow('CPU', d.cores ? `${d.cores} thread` : 'non esposti'),
    specRow('RAM stimata', d.memoryGB ? `${d.memoryGB} GB` : 'non esposta'),
    specRow('DPR', `×${d.dpr}`),
    specRow('Schermo', d.screen),
    specRow('Viewport', d.viewport),
    specRow('Refresh', d.refresh ? `${d.refresh} Hz` : 'non stimabile'),
    specRow('Touch', d.touch ? 'Sì' : 'No'),
    specRow('Riduci movimento', d.reducedMotion ? 'Sì' : 'No'),
    specRow('Lingua', d.language),
    specRow('Rete', d.online ? (d.connection === '—' ? 'online' : `online · ${d.connection}`) : 'offline'),
  ];
  box.innerHTML = rows.join('');
  if ($('quick-refresh')) $('quick-refresh').textContent = d.refresh ? `${d.refresh} Hz` : '—';
  renderReport();
}

/* ── score + history ──────────────────────────────────────────── */
const RING_CIRCUMFERENCE = 2 * Math.PI * 82;

function tierClasses() {
  return ['tier-software', 'tier-entry', 'tier-balanced', 'tier-fast', 'tier-high', 'tier-extreme'];
}

function railPosition(score) {
  // Six tiers, six evenly spaced labels on the rail. Each tier starts at its
  // label; scores interpolate inside the segment up to the next threshold.
  const stops = [0, 50, 130, 280, 550, 900];
  const positions = [0, 20, 40, 60, 80, 100];
  for (let i = 0; i < stops.length - 1; i++) {
    if (score < stops[i + 1]) {
      const ratio = (score - stops[i]) / (stops[i + 1] - stops[i]);
      return positions[i] + (positions[i + 1] - positions[i]) * clamp(ratio, 0, 1);
    }
  }
  return 100;
}

function applyScoreView(view) {
  if (!view) {
    if ($('score-value')) $('score-value').textContent = '—';
    if ($('score-ring-fg')) $('score-ring-fg').style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    if ($('score-tier')) { $('score-tier').className = 'score-tier'; $('score-tier').textContent = 'In attesa del test'; }
    if ($('score-note')) $('score-note').textContent = 'Esegui il benchmark per trasformare i numeri del driver in un indice leggibile.';
    if ($('result-score')) $('result-score').textContent = '—';
    if ($('result-tier')) { $('result-tier').className = 'result-tier'; $('result-tier').textContent = 'Nessun test'; }
    if ($('result-backend')) $('result-backend').textContent = '—';
    if ($('tier-marker')) $('tier-marker').style.left = '0%';
    if ($('result-fill')) $('result-fill').textContent = '—';
    if ($('result-texture')) $('result-texture').textContent = '—';
    if ($('result-geometry')) $('result-geometry').textContent = '—';
    if ($('result-compile')) $('result-compile').textContent = '—';
    for (const id of ['result-fill-bar', 'result-texture-bar', 'result-geometry-bar', 'result-compile-bar']) {
      if ($(id)) $(id).style.width = '0%';
    }
    return;
  }
  const score = Number(view.score) || 0;
  const tier = view.tier || tierForScore(score);
  const pct = score > 0 ? clamp(railPosition(score) / 100, 0.02, 1) : 0;
  if ($('score-value')) $('score-value').textContent = fmtInt(score);
  if ($('score-ring-fg')) $('score-ring-fg').style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct));
  if ($('score-tier')) {
    $('score-tier').className = `score-tier tier-${tier.id}`;
    $('score-tier').textContent = tier.label;
  }
  if ($('score-note')) {
    const res = view.width && view.height ? ` · ${view.width}×${view.height}` : '';
    $('score-note').textContent = `${tier.note}${res}`;
  }
  if ($('result-score')) $('result-score').textContent = fmtInt(score);
  if ($('result-tier')) {
    $('result-tier').className = `result-tier tier-${tier.id}`;
    $('result-tier').textContent = tier.label;
  }
  if ($('tier-marker')) $('tier-marker').style.left = `${railPosition(score)}%`;
  if ($('result-backend') && view.backend) $('result-backend').textContent = `${view.backend}${view.width ? ` · ${view.width}×${view.height}` : ''}`;

  const fill = Number(view.fill) || 0;
  const texture = Number(view.texture) || 0;
  const geometry = Number(view.geometry) || 0;
  const compile = view.compile == null ? null : Number(view.compile);
  const fillWidth = clamp(Math.pow(fill / 500, 0.55) * 100, 2, 100);
  const textureWidth = clamp(Math.pow(texture / 25, 0.55) * 100, 2, 100);
  const geometryWidth = clamp(Math.pow(geometry / 2000, 0.55) * 100, 2, 100);
  const compileWidth = compile == null ? 0 : clamp(100 - (compile / 40) * 100, 2, 100);
  if ($('result-fill')) $('result-fill').textContent = `${fill.toFixed(1)} MPix/s`;
  if ($('result-texture')) $('result-texture').textContent = `${texture.toFixed(2)} GTexel/s`;
  if ($('result-geometry')) $('result-geometry').textContent = `${geometry.toFixed(0)} MTri/s`;
  if ($('result-compile')) $('result-compile').textContent = compile == null ? 'n/d' : `${compile.toFixed(1)} ms`;
  if ($('result-fill-bar')) $('result-fill-bar').style.width = `${fillWidth}%`;
  if ($('result-texture-bar')) $('result-texture-bar').style.width = `${textureWidth}%`;
  if ($('result-geometry-bar')) $('result-geometry-bar').style.width = `${geometryWidth}%`;
  if ($('result-compile-bar')) $('result-compile-bar').style.width = `${compileWidth}%`;

  const selectedLabel = QUALITY[state.quality]?.label || 'Standard';
  if ($('score-quality')) $('score-quality').textContent = view.qualityLabel || selectedLabel;
}

function applyBenchResult(result) {
  applyScoreView({
    score: result.score,
    tier: result.tier,
    fill: result.fill.mpix,
    texture: result.texture.gtexel,
    geometry: result.geometry.mtri,
    compile: result.compile.ms,
    quality: result.quality,
    qualityLabel: result.qualityLabel,
    width: result.width,
    height: result.height,
    backend: result.backend,
  });
}

function applyHistoryEntry(entry) {
  if (!entry) { applyScoreView(null); return; }
  applyScoreView({
    score: entry.score,
    tier: entry.tier || tierForScore(entry.score),
    fill: entry.fill,
    texture: entry.texture,
    geometry: entry.geometry,
    compile: entry.compile,
    quality: entry.quality,
    qualityLabel: entry.qualityLabel || (QUALITY[entry.quality]?.label || 'Standard'),
    width: entry.width,
    height: entry.height,
    backend: entry.backend,
  });
}

function updateHistoryMeta() {
  const best = state.history.reduce((max, entry) => Math.max(max, entry.score), 0);
  const last = state.history[state.history.length - 1];
  if ($('score-best')) $('score-best').textContent = best ? fmtInt(best) : '—';
  if ($('score-runs')) $('score-runs').textContent = String(state.history.length);
  if ($('best-score')) $('best-score').textContent = best ? fmtInt(best) : '—';
  if ($('runs-count')) $('runs-count').textContent = String(state.history.length);
  if ($('last-run')) $('last-run').textContent = last ? fmtDate(last.ts) : '—';
  if ($('score-date')) $('score-date').textContent = last ? `Ultimo test · ${fmtDate(last.ts)}` : 'Mai eseguito';
  const clear = $('btn-clear-history');
  if (clear) clear.disabled = state.history.length === 0;
}

function renderHistory() {
  const wrap = $('history-chart')?.parentElement;
  const canvas = $('history-chart');
  if (!wrap || !canvas) return;
  const empty = $('history-empty');
  if (empty) empty.classList.toggle('hide', state.history.length > 0);
  updateHistoryMeta();
  const entries = state.history.slice(-12);
  if (!entries.length) {
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, wrap.clientWidth * dpr);
    canvas.height = Math.max(1, wrap.clientHeight * dpr);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, wrap.clientWidth);
  const h = Math.max(1, wrap.clientHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const pad = { top: 18, right: 10, bottom: 16, left: 10 };
  const chartW = w - pad.left - pad.right;
  const chartH = h - pad.top - pad.bottom;
  const max = Math.max(100, ...entries.map((entry) => entry.score));
  const best = entries.reduce((a, b) => (a.score >= b.score ? a : b));
  const gap = entries.length > 1 ? Math.min(10, chartW / entries.length * 0.28) : 0;
  const barW = Math.max(6, Math.min(34, (chartW - gap * (entries.length - 1)) / entries.length));

  // grid
  ctx.strokeStyle = 'rgba(255,255,255,.055)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const y = pad.top + (chartH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(w - pad.right, y);
    ctx.stroke();
  }

  const startX = pad.left + Math.max(0, chartW - (barW + gap) * entries.length) / 2;
  entries.forEach((entry, index) => {
    const x = startX + index * (barW + gap);
    const ratio = clamp(entry.score / max, 0, 1);
    const height = Math.max(4, ratio * chartH);
    const y = pad.top + chartH - height;
    const gradient = ctx.createLinearGradient(0, y, 0, y + height);
    if (entry === best) {
      gradient.addColorStop(0, '#ffb2e5');
      gradient.addColorStop(1, 'rgba(255,143,216,.32)');
    } else {
      gradient.addColorStop(0, 'rgba(111,247,228,.9)');
      gradient.addColorStop(0.55, 'rgba(106,168,255,.8)');
      gradient.addColorStop(1, 'rgba(177,140,255,.35)');
    }
    ctx.fillStyle = gradient;
    const radius = Math.min(5, barW / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.lineTo(x + barW - radius, y);
    ctx.quadraticCurveTo(x + barW, y, x + barW, y + radius);
    ctx.lineTo(x + barW, y + height);
    ctx.closePath();
    ctx.fill();
    if (entry === best) {
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = entry === best ? '#ffd9f1' : 'rgba(214,226,250,.65)';
    ctx.font = '600 8px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    if (barW >= 16) ctx.fillText(String(entry.score), x + barW / 2, Math.max(8, y - 5));
    ctx.fillStyle = 'rgba(150,165,196,.55)';
    ctx.font = '500 7px ui-monospace, SFMono-Regular, Menlo, monospace';
    if (barW >= 22) ctx.fillText(fmtShortTime(entry.ts), x + barW / 2, h - 4);
  });
}

function addHistory(result) {
  const entry = {
    ts: Date.now(),
    score: result.score,
    tier: result.tier,
    quality: result.quality,
    qualityLabel: result.qualityLabel,
    fill: result.fill.mpix,
    texture: result.texture.gtexel,
    geometry: result.geometry.mtri,
    compile: result.compile.ms,
    width: result.width,
    height: result.height,
    backend: result.backend,
    renderer: result.renderer,
    contextMs: result.contextMs,
  };
  state.history.push(entry);
  if (state.history.length > 24) state.history = state.history.slice(-24);
  saveHistory();
  saveLastBench(result);
  renderHistory();
  applyHistoryEntry(entry);
}

function restoreTestCards(result) {
  if (!result?.fill || !result.texture || !result.geometry) return;
  updateTestResult({ id: 'fill', result: result.fill });
  updateTestResult({ id: 'texture', result: result.texture });
  updateTestResult({ id: 'geometry', result: result.geometry });
  if (result.compile) updateTestResult({ id: 'compile', result: result.compile });
}

/* ── benchmark UI ─────────────────────────────────────────────── */
function resetCards() {
  const defaults = {
    fill: ['24 iterazioni', 'MPix/s'],
    texture: ['2048² · 8 tap', 'GTexel/s'],
    geometry: ['360k triangoli', 'MTri/s'],
    compile: ['420 istruzioni', 'ms'],
  };
  for (const [id, [extra, unit]] of Object.entries(defaults)) {
    const card = $(`test-${id}`);
    if (!card) continue;
    card.classList.remove('active', 'done', 'error');
    card.querySelector('.test-state').textContent = 'In attesa';
    card.querySelector('.test-value b').textContent = '—';
    card.querySelector('.test-value span').textContent = unit;
    card.querySelector('.test-bar i').style.width = '0%';
    const extraEl = $(`${id}-extra`);
    if (extraEl) extraEl.textContent = extra;
  }
  const resultBox = $('result-panel');
  if (resultBox) resultBox.classList.remove('error');
}

function markActive(stage) {
  const card = $(`test-${stage}`);
  if (card && !card.classList.contains('done')) {
    card.classList.add('active');
    const stateEl = card.querySelector('.test-state');
    if (stateEl) stateEl.textContent = 'In corso';
  }
}

function markError(stage) {
  const card = $(`test-${stage}`);
  if (card) {
    card.classList.remove('active');
    card.classList.add('error');
    const stateEl = card.querySelector('.test-state');
    if (stateEl) stateEl.textContent = 'Errore';
  }
}

function updateTestResult({ id, result }) {
  const card = $(`test-${id}`);
  if (!card) return;
  card.classList.remove('active', 'error');
  card.classList.add('done');
  const valueEl = card.querySelector('.test-value b');
  const unitEl = card.querySelector('.test-value span');
  const bar = card.querySelector('.test-bar i');
  const stateEl = card.querySelector('.test-state');
  const extraEl = $(`${id}-extra`);
  if (stateEl) stateEl.textContent = 'Completato';
  if (id === 'fill') {
    if (valueEl) valueEl.textContent = result.mpix.toFixed(result.mpix < 10 ? 2 : 1);
    if (unitEl) unitEl.textContent = 'MPix/s';
    if (bar) bar.style.width = `${clamp(Math.pow(result.mpix / 500, 0.55) * 100, 2, 100)}%`;
    if (extraEl) extraEl.textContent = `${fmtInt(Math.round(result.passes))} pass · ${Math.round(result.measuredMs)} ms`;
  } else if (id === 'texture') {
    if (valueEl) valueEl.textContent = result.gtexel.toFixed(2);
    if (unitEl) unitEl.textContent = 'GTexel/s';
    if (bar) bar.style.width = `${clamp(Math.pow(result.gtexel / 25, 0.55) * 100, 2, 100)}%`;
    if (extraEl) extraEl.textContent = `${result.size}² · ${result.taps} tap`;
  } else if (id === 'geometry') {
    if (valueEl) valueEl.textContent = result.mtri.toFixed(0);
    if (unitEl) unitEl.textContent = 'MTri/s';
    if (bar) bar.style.width = `${clamp(Math.pow(result.mtri / 2000, 0.55) * 100, 2, 100)}%`;
    if (extraEl) extraEl.textContent = `${fmtInt(result.triangles / 1000)}k tri · ${Math.round(result.measuredMs)} ms`;
  } else if (id === 'compile') {
    const ms = result.ms;
    if (valueEl) valueEl.textContent = ms == null ? 'n/d' : ms.toFixed(1);
    if (unitEl) unitEl.textContent = 'ms';
    if (bar) bar.style.width = ms == null ? '0%' : `${clamp(100 - (ms / 40) * 100, 2, 100)}%`;
    if (extraEl) extraEl.textContent = `${result.instructions} istruzioni`;
    if (stateEl) stateEl.textContent = ms == null ? 'Non disp.' : 'Completato';
  }
}

function setProgress(fraction) {
  const pct = Math.round(clamp(fraction, 0, 1) * 100);
  const bar = $('bench-progress');
  const track = $('bench-progressbar');
  if (bar) bar.style.width = `${pct}%`;
  if (track) track.setAttribute('aria-valuenow', String(pct));
}

function setBenchPhase(text) {
  if ($('bench-phase')) $('bench-phase').textContent = text;
}

function setBenchState(text) {
  if ($('bench-state')) $('bench-state').textContent = text;
}

function setBenchRunning(value) {
  state.running = value;
  document.body.classList.toggle('benching', value);
  const strip = document.querySelector('.bench-strip');
  if (strip) {
    if (value) strip.classList.remove('done', 'error');
    strip.classList.toggle('running', value);
  }
  const overlay = $('bench-overlay');
  if (overlay) overlay.hidden = !value;
  for (const id of ['btn-run-main', 'btn-run-hero', 'btn-run-bench', 'btn-rescan']) {
    const button = $(id);
    if (button) button.disabled = value || !state.caps?.available;
  }
  for (const button of document.querySelectorAll('#quality button')) button.disabled = value;
  const stress = $('btn-stress');
  const pause = $('btn-pause');
  if (stress) stress.disabled = value || !state.showcase;
  if (pause) pause.disabled = value || !state.showcase;
  if (value) {
    setBenchState('Benchmark in corso');
    setProgress(0);
    document.querySelectorAll('.test-card').forEach((card) => card.classList.remove('done', 'error'));
  }
}

async function runBench() {
  if (state.running) return;
  if (!state.caps?.available) {
    toast('WebGL non è disponibile: impossibile eseguire il benchmark.', 'bad');
    return;
  }
  const quality = QUALITY[state.quality];
  state.running = true;
  setBenchRunning(true);
  resetCards();
  applyScoreView(null);
  state.lastBench = null;
  log(`Benchmark ${quality.label} (${quality.width}×${quality.height})…`, 'info');
  log('Il render 3D viene messo in pausa per una misura pulita', 'dim');
  state.showcase?.pause();
  const started = performance.now();
  let lastStage = '';

  try {
    const result = await runBenchmark({
      quality: state.quality,
      onProgress: ({ fraction, label, stage }) => {
        setProgress(fraction);
        if (label) setBenchPhase(label);
        if (stage && stage !== lastStage && ['fill', 'texture', 'geometry', 'compile'].includes(stage)) {
          lastStage = stage;
          markActive(stage);
        }
      },
      onTest: (payload) => {
        updateTestResult(payload);
        const value = payload.id === 'fill'
          ? `${payload.result.mpix.toFixed(1)} MPix/s`
          : payload.id === 'texture'
            ? `${payload.result.gtexel.toFixed(2)} GTexel/s`
            : payload.id === 'geometry'
              ? `${payload.result.mtri.toFixed(0)} MTri/s`
              : payload.result.ms == null ? 'n/d' : `${payload.result.ms.toFixed(1)} ms`;
        log(`${payload.id}: ${value}`, 'ok');
      },
    });

    const elapsed = ((performance.now() - started) / 1000).toFixed(1);
    state.lastBench = result;
    applyBenchResult(result);
    addHistory(result);
    setProgress(1);
    setBenchState('Benchmark completato');
    setBenchPhase(`${result.score} punti · ${result.tier.label} · ${elapsed} s · ${result.fill.mpix.toFixed(1)} MPix/s`);
    const strip = document.querySelector('.bench-strip');
    if (strip) { strip.classList.remove('running'); strip.classList.add('done'); }
    log(`Punteggio composito: ${result.score} (${result.tier.label}) in ${elapsed}s`, 'ok');
    log(`Backend benchmark: ${result.backend} · ${result.width}×${result.height} · compilazione ${result.compile.ms == null ? 'n/d' : result.compile.ms.toFixed(1) + ' ms'}`, 'dim');
    renderReport();
    toast(`Benchmark completato · indice ${fmtInt(result.score)}`, 'ok');
    $('sr-status').textContent = `Benchmark completato. Indice ${result.score}, livello ${result.tier.label}.`;
  } catch (error) {
    const strip = document.querySelector('.bench-strip');
    if (strip) { strip.classList.remove('running'); strip.classList.add('error'); }
    setBenchState('Benchmark non riuscito');
    setBenchPhase(error?.message || 'Errore sconosciuto');
    if (lastStage) markError(lastStage);
    log(`Errore benchmark: ${error?.message || error}`, 'bad');
    toast(`Benchmark non riuscito: ${error?.message || 'errore sconosciuto'}`, 'bad');
  } finally {
    state.running = false;
    setBenchRunning(false);
    state.showcase?.resume();
    if ($('bench-overlay')) $('bench-overlay').hidden = true;
    document.body.classList.remove('benching');
    for (const id of ['btn-run-main', 'btn-run-hero', 'btn-run-bench']) {
      const button = $(id);
      if (button) button.disabled = !state.caps?.available;
    }
    for (const button of document.querySelectorAll('#quality button')) button.disabled = false;
    const stress = $('btn-stress');
    const pause = $('btn-pause');
    if (stress) stress.disabled = !state.showcase;
    if (pause) pause.disabled = !state.showcase;
    if (state.caps?.available) log('Render 3D ripristinato', 'dim');
    ensureRefresh();
  }
}

/* ── quality / extensions / nav ───────────────────────────────── */
function renderQuality() {
  for (const button of document.querySelectorAll('#quality button')) {
    const on = button.dataset.quality === state.quality;
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
  }
  const strip = document.querySelector('.bench-strip');
  if (!state.running) {
    strip?.classList.remove('done', 'error');
    setBenchState('Pronto per il test');
    setBenchPhase(QUALITY[state.quality].description);
    setProgress(0);
  }
  if (!state.lastBench && !state.history.length && $('score-quality')) {
    $('score-quality').textContent = QUALITY[state.quality].label;
  }
}

function setQuality(value) {
  if (state.running || !validQuality(value)) return;
  state.quality = value;
  try { localStorage.setItem(QUALITY_KEY, value); } catch { /* noop */ }
  renderQuality();
  log(`Qualità benchmark: ${QUALITY[value].label} (${QUALITY[value].description})`, 'dim');
}

function filterExtensions() {
  const search = $('ext-search');
  const list = $('ext-list');
  const count = $('ext-count');
  if (!list || !count) return;
  const query = (search?.value || '').trim().toLowerCase();
  const chips = [...list.querySelectorAll('.ext-chip')];
  let shown = 0;
  for (const chip of chips) {
    const match = !query || chip.dataset.name.includes(query);
    chip.hidden = !match;
    if (match) shown++;
  }
  count.textContent = query ? `${shown}/${chips.length}` : String(chips.length);
  let note = list.querySelector('.ext-note');
  if (query && shown === 0) {
    if (!note) {
      note = document.createElement('p');
      note.className = 'ext-note';
      list.append(note);
    }
    note.textContent = `Nessuna estensione contiene “${search.value.trim()}”.`;
  } else if (note) {
    note.remove();
  }
}

function initNav() {
  const links = [...document.querySelectorAll('.mast-nav a')];
  if (!links.length) return;
  const sections = links.map((link) => document.querySelector(link.getAttribute('href'))).filter(Boolean);
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const link of links) {
        link.classList.toggle('on', link.getAttribute('href') === `#${entry.target.id}`);
      }
    }
  }, { rootMargin: '-30% 0px -60% 0px', threshold: 0 });
  sections.forEach((section) => observer.observe(section));
}

function initReveals() {
  const elements = [...document.querySelectorAll('.reveal')];
  if (prefersReduced) {
    elements.forEach((element) => element.classList.add('in'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });
  elements.forEach((element) => observer.observe(element));
}

/* ── actions ──────────────────────────────────────────────────── */
async function copyReport() {
  renderReport();
  const text = state.report || JSON.stringify(buildReport(), null, 2);
  const ok = await copyText(text);
  toast(ok ? 'JSON copiato negli appunti' : 'Appunti bloccati: copia dal riquadro', ok ? 'ok' : 'warn');
  if (ok) log('Report JSON copiato negli appunti', 'ok');
  else showCopyFallback(text, 'Report JSON');
}

function downloadReport() {
  renderReport();
  const blob = new Blob([state.report || JSON.stringify(buildReport(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  anchor.href = url;
  anchor.download = `webgl-diagnostics-${stamp}.json`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
  toast('Report JSON scaricato', 'ok');
  log('Report JSON scaricato', 'ok');
}

async function shareReport() {
  const text = summaryText();
  if (navigator.share) {
    try {
      await navigator.share({
        title: 'GPU Lab — WebGL Diagnostics',
        text: text.slice(0, 1600),
        url: location.href,
      });
      toast('Condivisione avviata', 'ok');
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return;
    }
  }
  const ok = await copyText(text);
  toast(ok ? 'Riepilogo copiato negli appunti' : 'Appunti bloccati: copia dal riquadro', ok ? 'ok' : 'warn');
  if (!ok) showCopyFallback(text, 'Riepilogo GPU');
}

async function rescan() {
  if (state.running) return;
  log('Nuova scansione delle capacità WebGL…', 'info');
  const caps = collectCapabilities();
  state.caps = caps;
  renderCaps();
  renderReport();
  updateHeadStatus();
  log(`Scansione: ${caps.available ? (caps.webgl2 ? 'WebGL 2' : 'WebGL 1') : 'nessun WebGL'} · ${caps.extensions.length} estensioni`, caps.available ? 'ok' : 'bad');
  toast('Diagnostica aggiornata', caps.available ? 'ok' : 'warn');
}

function clearHistory() {
  state.history = [];
  state.lastBench = null;
  saveHistory();
  try { localStorage.removeItem(LAST_BENCH_KEY); } catch { /* storage disabled */ }
  resetCards();
  const strip = document.querySelector('.bench-strip');
  strip?.classList.remove('done', 'error', 'running');
  renderHistory();
  applyScoreView(null);
  renderQuality();
  renderReport();
  toast('Cronologia e ultimo risultato cancellati', 'ok');
  log('Cronologia e ultimo risultato cancellati', 'dim');
}

/* ── showcase bootstrap ───────────────────────────────────────── */
async function initShowcaseAsync() {
  if ($('btn-stress')) $('btn-stress').disabled = true;
  if ($('btn-pause')) $('btn-pause').disabled = true;
  try {
    // Load Three.js and the GLB only when the showcase is actually needed, so
    // the diagnostics and benchmark never depend on the 3D vendor bundle.
    const { initShowcase } = await import('./showcase.js');
    const api = await initShowcase({
      canvas: $('scene-canvas'),
      sparkline: $('sparkline'),
      statusEl: $('scene-status'),
      fpsEl: $('scene-fps'),
      frameEl: $('scene-frame'),
      callsEl: $('scene-calls'),
      trisEl: $('scene-tris'),
      qualityEl: $('scene-quality'),
      onEvent: (message, level) => log(message, level),
    });
    if (!api) {
      if ($('scene-status')) $('scene-status').textContent = 'Render 3D non disponibile';
      document.querySelector('.showcase')?.classList.add('no-webgl');
      log('Showcase 3D non avviato: il resto della diagnostica resta disponibile', 'warn');
      return;
    }
    state.showcase = api;
    if ($('btn-stress')) $('btn-stress').disabled = false;
    if ($('btn-pause')) $('btn-pause').disabled = false;
    if ($('strip-model-size')) {
      $('strip-model-size').textContent = api.info.fallback
        ? 'fallback procedurale'
        : (api.info.modelTriangles ? `${fmtInt(api.info.modelTriangles)} triangoli` : 'modello pronto');
    }
    renderReport();
    ensureRefresh();
  } catch (error) {
    log(`Showcase 3D non avviato: ${error.message}`, 'warn');
    if ($('scene-status')) $('scene-status').textContent = 'Render 3D non disponibile';
    toast('Showcase 3D non disponibile', 'warn');
  }
}

/* ── wiring ───────────────────────────────────────────────────── */
function wireUI() {
  $('btn-run-main')?.addEventListener('click', runBench);
  $('btn-run-hero')?.addEventListener('click', runBench);
  $('btn-run-bench')?.addEventListener('click', runBench);

  for (const button of document.querySelectorAll('#quality button')) {
    button.addEventListener('click', () => setQuality(button.dataset.quality));
  }

  $('btn-stress')?.addEventListener('click', () => {
    if (!state.showcase) {
      toast('Showcase 3D non disponibile', 'warn');
      return;
    }
    const next = !state.showcase.stats.stress;
    state.showcase.setStress(next);
    const button = $('btn-stress');
    if (button) {
      button.classList.toggle('on', next);
      button.setAttribute('aria-pressed', String(next));
    }
    log(next ? 'Stress mode attiva: risoluzione e particelle aumentate' : 'Stress mode disattivata', next ? 'warn' : 'dim');
    toast(next ? 'Stress mode: carico aumentato' : 'Stress mode disattivata', next ? 'warn' : 'ok');
  });

  $('btn-pause')?.addEventListener('click', () => {
    if (!state.showcase) return;
    const paused = state.showcase.setPaused(!state.showcase.stats.paused);
    const button = $('btn-pause');
    if (button) {
      button.classList.toggle('on', paused);
      button.setAttribute('aria-pressed', String(paused));
      const label = button.querySelector('span');
      if (label) label.textContent = paused ? 'Riprendi' : 'Pausa';
    }
    log(paused ? 'Render 3D in pausa' : 'Render 3D ripreso', 'dim');
  });

  $('btn-copy')?.addEventListener('click', copyReport);
  $('btn-download')?.addEventListener('click', downloadReport);
  $('btn-share')?.addEventListener('click', shareReport);
  $('btn-rescan')?.addEventListener('click', rescan);
  $('btn-clear-log')?.addEventListener('click', () => {
    $('log').innerHTML = '';
    log('Log pulito', 'dim');
  });
  $('btn-clear-history')?.addEventListener('click', clearHistory);
  $('btn-ext-copy')?.addEventListener('click', async () => {
    const names = state.caps?.extensions || [];
    if (!names.length) { toast('Nessuna estensione da copiare', 'warn'); return; }
    const text = names.join('\n');
    const ok = await copyText(text);
    toast(ok ? `${names.length} estensioni copiate` : 'Appunti bloccati: copia dal riquadro', ok ? 'ok' : 'warn');
    if (!ok) showCopyFallback(text, 'Estensioni WebGL');
  });
  $('ext-search')?.addEventListener('input', filterExtensions);

  // keep the canvas/score sparkline crisp when the window is resized
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { renderHistory(); renderReport(); }, 180);
  });
}

/* ── boot ─────────────────────────────────────────────────────── */
function boot() {
  const storedQuality = localStorage.getItem(QUALITY_KEY);
  state.quality = validQuality(storedQuality) ? storedQuality : 'standard';
  state.history = loadHistory();
  renderQuality();
  initReveals();
  initNav();
  wireUI();
  if ($('btn-stress')) $('btn-stress').disabled = true;
  if ($('btn-pause')) $('btn-pause').disabled = true;

  log(`GPU Lab v${VERSION} · diagnostica avviata`, 'info');
  log(`Workload: ${PROBE.fillIterations} iterazioni fill · ${PROBE.textureTaps} tap texture · ${fmtInt(PROBE.geometryTriangles)} triangoli`, 'dim');

  state.caps = collectCapabilities();
  renderCaps();
  if (state.caps.available) {
    log(`${state.caps.webgl2 ? 'WebGL 2' : 'WebGL 1'} · ${state.caps.bestRenderer}`, 'ok');
    log(`${state.caps.extensions.length} estensioni WebGL · ${state.caps.gpuFamily}`, 'dim');
    if (state.caps.software) {
      log('Renderer software rilevato: i punteggi saranno molto bassi ma il contesto è valido', 'warn');
      toast('Renderer software: i punteggi saranno bassi', 'warn');
    }
  } else {
    log('WebGL non disponibile: benchmark disattivato', 'bad');
    toast('WebGL non disponibile in questo browser', 'bad');
  }
  renderHistory();
  state.lastBench = loadLastBench();
  if (state.lastBench) {
    applyBenchResult(state.lastBench);
    restoreTestCards(state.lastBench);
  } else if (state.history.length) {
    applyHistoryEntry(state.history[state.history.length - 1]);
  } else {
    applyScoreView(null);
  }
  renderReport();
  initShowcaseAsync();

  getWebGPUInfo().then((info) => {
    state.webgpu = info;
    renderWebGPU();
    renderReport();
    log(info.available
      ? `WebGPU: adapter ${info.info?.vendor || ''} ${info.info?.architecture || ''}`.trim()
      : `WebGPU: ${info.reason}`, info.available ? 'ok' : 'dim');
  }).catch((error) => {
    state.webgpu = { available: false, reason: error.message, features: [], limits: {} };
    renderWebGPU();
    renderReport();
  });

  getDeviceInfo().then((device) => {
    state.device = device;
    renderDevice();
    log(`Dispositivo: ${device.os} · ${device.cores || '?'} thread · ${device.dpr}× DPR · ${device.refresh || '?'} Hz`, 'dim');
    ensureRefresh();
  }).catch((error) => {
    log(`Info dispositivo non disponibili: ${error.message}`, 'warn');
  });

  window.gpuLab = {
    get state() { return state; },
    runBenchmark: runBench,
    collect: collectCapabilities,
    report: buildReport,
  };
}

boot();
