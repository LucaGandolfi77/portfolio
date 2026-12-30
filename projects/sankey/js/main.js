/* Sankey Studio — bootstrap, settings, persistence and export wiring */
import { PALETTES, PRESETS } from './config.js';
import { detect, initLang, getLang, t, applyStatic } from './i18n.js';
import { profile, setSettings, setData, setPreset, reset as resetStore } from './storage.js';
import { fmt } from './parse.js';
import { SankeyRenderer } from './render.js';
import { buildSvgClone, rasterize, downloadBlob } from './export.js';
import { ui } from './ui.js';

const $ = (id) => document.getElementById(id);

const svgEl = $('sankeySVG');
const scrollEl = $('scroll');
const dataInput = $('dataInput');
const presetSel = $('preset');
const schemeSel = $('scheme');
const colorRow = $('colorRow');
const nodeWidth = $('nodeWidth');
const nodePadding = $('nodePadding');
const heightV = $('heightV');
const alignR = $('alignR');
const nodeColor = $('nodeColor');
const linkColor = $('linkColor');
const showValues = $('showValues');
const showLinkValues = $('showLinkValues');
const focusToggle = $('focusToggle');
const resetBtn = $('resetBtn');
const vw = $('vw');
const vp = $('vp');
const hh = $('hh');
const al = $('al');
const dataStats = $('dataStats');
const stNodes = $('stNodes');
const stLinks = $('stLinks');
const stTotal = $('stTotal');
const announceEl = $('announce');

let renderTimer = 0;
let lastWidth = 0;

function countWord(count, oneKey, manyKey) {
  return t(count === 1 ? oneKey : manyKey);
}

function updateStats({ nodes, links, total }) {
  const lang = getLang();
  const nodeWord = countWord(nodes, 'nodeOne', 'nodeMany');
  const flowWord = countWord(links, 'flowOne', 'flowMany');
  if (dataStats) dataStats.textContent = nodes + ' ' + nodeWord + ' · ' + links + ' ' + flowWord;
  if (stNodes) stNodes.innerHTML = '<b>' + nodes + '</b> ' + nodeWord;
  if (stLinks) stLinks.innerHTML = '<b>' + links + '</b> ' + flowWord;
  if (stTotal) stTotal.innerHTML = 'Σ <b>' + fmt(total, lang) + '</b>';
}

const renderer = new SankeyRenderer({
  svgEl,
  scrollEl,
  tipEl: $('tip'),
  emptyEl: $('emptyMsg'),
  errEl: $('errBox'),
  t,
  getLang,
  onStats: updateStats,
  onAnnounce: (message) => { if (announceEl) announceEl.textContent = message; }
});

function readControls() {
  const clampInt = (el, min, max) => Math.min(max, Math.max(min, parseInt(el.value, 10) || min));
  return {
    nodeWidth: clampInt(nodeWidth, 4, 48),
    nodePadding: clampInt(nodePadding, 4, 44),
    height: clampInt(heightV, 260, 1200),
    align: Math.min(3, Math.max(0, parseInt(alignR.value, 10) || 0)),
    scheme: schemeSel.value,
    nodeColor: nodeColor.value,
    linkColor: linkColor.value,
    showValues: showValues.checked,
    showLinks: showLinkValues.checked,
    focus: focusToggle.checked
  };
}

function applyColorRow(scheme) {
  colorRow.classList.toggle('hidden', scheme !== 'custom');
}

function updateValueLabels(controls) {
  if (vw) vw.textContent = controls.nodeWidth + ' px';
  if (vp) vp.textContent = controls.nodePadding + ' px';
  if (hh) hh.textContent = controls.height + ' px';
  const alignKey = ['alignJustify', 'alignLeft', 'alignRight', 'alignCenter'][controls.align] || 'alignJustify';
  if (al) al.textContent = t(alignKey);
}

function applySettings(settings) {
  nodeWidth.value = settings.nodeWidth;
  nodePadding.value = settings.nodePadding;
  heightV.value = settings.height;
  alignR.value = settings.align;
  schemeSel.value = settings.scheme;
  nodeColor.value = settings.nodeColor;
  linkColor.value = settings.linkColor;
  showValues.checked = settings.showValues;
  showLinkValues.checked = settings.showLinks;
  focusToggle.checked = settings.focus;
  applyColorRow(settings.scheme);
  updateValueLabels(readControls());
}

function renderNow() {
  clearTimeout(renderTimer);
  renderTimer = 0;
  lastWidth = scrollEl.clientWidth;
  const controls = readControls();
  applyColorRow(controls.scheme);
  updateValueLabels(controls);
  renderer.render(dataInput.value, controls);
}

function scheduleRender() {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(renderNow, 140);
}

function hasChart() {
  return svgEl.childElementCount > 0;
}

function exportSvg() {
  if (!hasChart()) {
    ui.toast(t('toastExportEmpty'));
    return;
  }
  try {
    const { str } = buildSvgClone(svgEl);
    downloadBlob(new Blob([str], { type: 'image/svg+xml;charset=utf-8' }), 'sankey.svg');
    ui.toast(t('toastSvgSaved'));
  } catch (error) {
    console.error(error);
    ui.toast(t('toastExportFailed'));
  }
}

async function exportRaster(type) {
  if (!hasChart()) {
    ui.toast(t('toastExportEmpty'));
    return;
  }
  ui.toast(t('toastPreparing'));
  try {
    const background = getComputedStyle(scrollEl).getPropertyValue('--sk-export-bg').trim() || '#070b1c';
    const blob = await rasterize(svgEl, type, background);
    if (type === 'png' && navigator.share && navigator.canShare) {
      try {
        const file = new File([blob], 'sankey.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Sankey' });
          ui.toast(t('toastShared'));
          return;
        }
      } catch (error) {
        if (error && error.name === 'AbortError') return;
      }
    }
    downloadBlob(blob, type === 'png' ? 'sankey.png' : 'sankey.jpg');
    ui.toast(t('toastImageSaved'));
  } catch (error) {
    console.error(error);
    ui.toast(t('toastExportFailed'));
  }
}

function resetWorkspace() {
  ui.openModal({
    title: t('resetTitle'),
    body: '<p>' + t('resetConfirm') + '</p>',
    actions: [
      { label: t('cancel') },
      {
        label: t('confirm'),
        primary: true,
        fn: () => {
          resetStore();
          dataInput.value = PRESETS.basic;
          presetSel.value = 'basic';
          applySettings(profile.settings);
          renderNow();
          ui.toast(t('resetDone'));
        }
      }
    ]
  });
}

/* ------------------------------------------------------------------ wiring */

dataInput.addEventListener('input', () => {
  presetSel.value = 'custom';
  setData(dataInput.value, 'custom');
  scheduleRender();
});

presetSel.addEventListener('change', () => {
  const value = presetSel.value;
  if (PRESETS[value]) {
    dataInput.value = PRESETS[value];
    setData(dataInput.value, value);
    renderNow();
  } else {
    setPreset('custom');
  }
});

[nodeWidth, nodePadding, heightV, alignR].forEach((input) => {
  input.addEventListener('input', () => {
    const controls = readControls();
    updateValueLabels(controls);
    setSettings({
      nodeWidth: controls.nodeWidth,
      nodePadding: controls.nodePadding,
      height: controls.height,
      align: controls.align
    });
    scheduleRender();
  });
});

schemeSel.addEventListener('change', () => {
  const controls = readControls();
  applyColorRow(controls.scheme);
  setSettings({ scheme: controls.scheme });
  renderNow();
});

[nodeColor, linkColor].forEach((input) => {
  input.addEventListener('input', () => {
    setSettings({ nodeColor: nodeColor.value, linkColor: linkColor.value });
    scheduleRender();
  });
});

[showValues, showLinkValues, focusToggle].forEach((input) => {
  input.addEventListener('change', () => {
    setSettings({
      showValues: showValues.checked,
      showLinks: showLinkValues.checked,
      focus: focusToggle.checked
    });
    renderNow();
  });
});

$('autoColor').addEventListener('click', () => {
  const keys = Object.keys(PALETTES).filter((key) => key !== 'custom');
  const pick = keys[Math.floor(Math.random() * keys.length)];
  schemeSel.value = pick;
  applyColorRow(pick);
  setSettings({ scheme: pick });
  renderNow();
  const key = 'palette' + pick.charAt(0).toUpperCase() + pick.slice(1);
  ui.toast(t('toastPalette', { name: t(key) }));
});

$('renderBtn').addEventListener('click', () => {
  renderNow();
});

$('dlPng').addEventListener('click', () => exportRaster('png'));
$('dlJpg').addEventListener('click', () => exportRaster('jpg'));
$('dlSvg').addEventListener('click', exportSvg);
resetBtn.addEventListener('click', resetWorkspace);

document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    renderNow();
  }
});

document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('sk-paused', document.hidden);
});

window.addEventListener('sankey:langchange', () => {
  applyStatic(document);
  renderNow();
});

let resizeTimerId = 0;
function handleResize() {
  const width = scrollEl.clientWidth;
  if (!width || Math.abs(width - lastWidth) < 2) return;
  clearTimeout(resizeTimerId);
  resizeTimerId = setTimeout(() => {
    if (Math.abs(scrollEl.clientWidth - lastWidth) >= 2) renderNow();
  }, 140);
}
if (window.ResizeObserver) {
  try {
    new ResizeObserver(handleResize).observe(scrollEl);
  } catch (error) { /* ignore */ }
}
window.addEventListener('resize', handleResize);

/* ------------------------------------------------------------------ boot */

initLang(detect());
applyStatic(document);
applySettings(profile.settings);

const storedPreset = PRESETS[profile.preset] ? profile.preset : 'basic';
presetSel.value = profile.data == null ? storedPreset : (PRESETS[profile.preset] ? profile.preset : 'custom');
dataInput.value = profile.data != null ? profile.data : (PRESETS[storedPreset] || PRESETS.basic);
renderNow();

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    if (Math.abs(scrollEl.clientWidth - lastWidth) >= 2) renderNow();
  }).catch(() => {});
}

