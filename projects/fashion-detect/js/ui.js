/* Fashion Detect — Liquid Glass renderers: results, palette, products, history and accessible dialogs */
import { PRODUCT_BY_ID, STATE_ART } from './config.js';
import { t, getLang } from './i18n.js';
import { displayLabel } from './labels.js';
import { colorName } from './palette.js';

const $ = (id) => document.getElementById(id);

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function icon(name, cls = '') {
  return `<svg class="ico${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#${name}"></use></svg>`;
}

let toastTimer = 0;
export function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
}

export function modalConfirm({ title, message = '', confirmLabel = null, cancelLabel = null, danger = true }) {
  return new Promise((resolve) => {
    const dlg = $('modal');
    if (!dlg) { resolve(true); return; }
    const lastFocus = document.activeElement;
    $('modalTitle').textContent = title || t('confirm');
    $('modalBody').textContent = message;
    const okBtn = $('modalConfirm');
    const cancelBtn = $('modalCancel');
    okBtn.textContent = confirmLabel || t('confirm');
    cancelBtn.textContent = cancelLabel || t('cancel');
    okBtn.classList.toggle('fd-btn--danger', !!danger);
    const finish = (value) => {
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      dlg.onclick = null;
      dlg.oncancel = null;
      if (dlg.open) dlg.close();
      resolve(value);
      if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) {
        try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
      }
    };
    okBtn.onclick = () => finish(true);
    cancelBtn.onclick = () => finish(false);
    dlg.onclick = (event) => { if (event.target === dlg) finish(false); };
    dlg.oncancel = (event) => { event.preventDefault(); finish(false); };
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
    cancelBtn.focus();
  });
}

export function renderPresets(presets, activeId, lang) {
  const box = $('labelPresets');
  if (!box) return;
  box.innerHTML = presets.map((p) => `
    <button class="fd-chip${p.id === activeId ? ' is-active' : ''}" type="button" data-preset="${esc(p.id)}" aria-pressed="${p.id === activeId}">
      ${esc((lang === 'it' ? p.it : p.en) || p.en)}
    </button>`).join('');
}

export function setLabelsValue(text) {
  const el = $('labelsInput');
  if (el && el.value !== text) el.value = text;
}

export function setAnalyzeEnabled(enabled) {
  const btn = $('analyzeBtn');
  if (btn) btn.disabled = !enabled;
}

export function setAnalyzing(active) {
  const btn = $('analyzeBtn');
  const label = $('analyzeLabel');
  if (btn) btn.classList.toggle('is-busy', !!active);
  if (label) label.textContent = active ? t('analyzingBtn') : t('analyzeBtn');
}

export function setModelStatus(state, text) {
  const wrap = $('modelStatus');
  const el = $('modelStatusText');
  if (wrap) wrap.dataset.state = state;
  if (el) el.textContent = text;
}

export function setProgress(visible, pct = 0, text = '') {
  const box = $('modelProgress');
  const bar = $('modelProgressBar');
  const label = $('modelProgressText');
  if (box) box.classList.toggle('hidden', !visible);
  if (bar) bar.style.width = Math.max(0, Math.min(100, Math.round(pct))) + '%';
  if (label) label.textContent = text;
}

export function setAnalyzeError(title, message) {
  const box = $('analyzeError');
  if (!box) return;
  const visible = !!message;
  box.classList.toggle('hidden', !visible);
  if ($('analyzeErrorTitle')) $('analyzeErrorTitle').textContent = title || '';
  if ($('analyzeErrorText')) $('analyzeErrorText').textContent = message || '';
}

export function renderMiniPalette(colors, lang) {
  const wrap = $('quickPaletteWrap');
  const box = $('quickPalette');
  if (!wrap || !box) return;
  const list = Array.isArray(colors) ? colors : [];
  if (!list.length) { wrap.classList.add('hidden'); box.innerHTML = ''; return; }
  wrap.classList.remove('hidden');
  box.innerHTML = list.map((hex) => `<span class="fd-swatch fd-swatch--mini" style="--sw:${esc(hex)}" title="${esc(colorName(hex, lang))} · ${esc(hex)}"></span>`).join('');
}

export function showPreview({ src, kind, width, height, alt }) {
  const empty = $('previewEmpty');
  const wrap = $('previewWrap');
  const img = $('previewImg');
  const kindEl = $('previewKind');
  const dimsEl = $('previewDims');
  if (!empty || !wrap || !img) return;
  empty.classList.add('hidden');
  wrap.classList.remove('hidden');
  img.src = src;
  img.alt = alt || '';
  if (kindEl) kindEl.textContent = kind === 'demo' ? t('demoLabel') : t('photoLabel');
  if (dimsEl) dimsEl.textContent = width && height ? t('dimensions', { w: width, h: height }) : '';
}

export function clearPreview() {
  const empty = $('previewEmpty');
  const wrap = $('previewWrap');
  const img = $('previewImg');
  if (empty) empty.classList.remove('hidden');
  if (wrap) wrap.classList.add('hidden');
  if (img) { img.removeAttribute('src'); img.alt = ''; }
  renderMiniPalette([], getLang());
}

function confidenceLabelKey(tier) {
  if (tier === 'high') return 'confidenceHigh';
  if (tier === 'medium') return 'confidenceMedium';
  return 'confidenceLow';
}

export function renderResults(data, lang = getLang()) {
  const empty = $('resultEmpty');
  const content = $('resultContent');
  if (!empty || !content) return;
  if (!data || !data.top) {
    empty.classList.remove('hidden');
    content.classList.add('hidden');
    return;
  }
  empty.classList.add('hidden');
  content.classList.remove('hidden');

  const top = data.top;
  const tier = data.confidence || 'low';
  if ($('resultKicker')) $('resultKicker').textContent = t('resultsTitle');
  if ($('resultTitle')) $('resultTitle').textContent = displayLabel(top.label, lang);
  if ($('resultScore')) $('resultScore').textContent = `${top.pct ?? Math.round((top.score || 0) * 100)}%`;
  const conf = $('resultConfidence');
  if (conf) {
    conf.textContent = t(confidenceLabelKey(tier));
    conf.className = `fd-tier is-${tier}`;
  }
  if ($('resultBar')) $('resultBar').style.width = `${Math.max(0, Math.min(100, top.pct ?? Math.round((top.score || 0) * 100)))}%`;
  const low = $('resultLowHint');
  if (low) {
    low.textContent = tier === 'low' ? t('lowConfidenceHint') : '';
    low.classList.toggle('hidden', tier !== 'low');
  }

  const list = $('resultList');
  if (list) {
    list.innerHTML = data.labels.map((row, i) => `
      <div class="fd-rank__row${i === 0 ? ' is-top' : ''}">
        <span class="fd-rank__name">${esc(displayLabel(row.label, lang))}</span>
        <span class="fd-rank__bar"><i style="width:${row.pct}%"></i></span>
        <span class="fd-rank__pct">${row.pct}%</span>
      </div>`).join('');
  }

  const paletteBox = $('paletteList');
  if (paletteBox) {
    const colors = Array.isArray(data.palette) ? data.palette : [];
    paletteBox.innerHTML = colors.map((hex) => `
      <div class="fd-swatch-card">
        <span class="fd-swatch" style="--sw:${esc(hex)}"></span>
        <b>${esc(colorName(hex, lang))}</b>
        <small>${esc(hex)}</small>
      </div>`).join('');
  }

  const productSection = $('productSection');
  const productsBox = $('productList');
  if (productsBox) {
    const products = Array.isArray(data.products) ? data.products.slice(0, 4) : [];
    if (productSection) productSection.classList.toggle('hidden', !products.length && !!data.saved);
    productsBox.innerHTML = products.map(({ product, pct }) => {
      const name = lang === 'it' ? product.it : product.en;
      const desc = lang === 'it' ? product.descIt : product.descEn;
      return `<article class="fd-product">
        <img src="${esc(product.img)}" width="96" height="120" alt="${esc(name)}" loading="lazy" decoding="async">
        <div class="fd-product__body">
          <b>${esc(name)}</b>
          <small>${esc(desc)}</small>
          <span class="fd-product__bar"><i style="width:${pct}%"></i></span>
          <span class="fd-product__pct">${pct}% ${esc(t('match'))}</span>
        </div>
      </article>`;
    }).join('');
  }
}

export function renderSavedScan(scan, lang = getLang()) {
  if (!scan) return;
  const product = scan.product && PRODUCT_BY_ID[scan.product] ? PRODUCT_BY_ID[scan.product] : null;
  const top = { label: scan.topLabel, score: scan.topScore, pct: scan.topPct };
  const rest = (scan.labels || []).filter((row) => row.label !== scan.topLabel).map((row) => ({
    ...row, pct: row.pct || Math.round((row.score || 0) * 100)
  }));
  renderResults({
    top,
    labels: [top, ...rest].slice(0, 6),
    confidence: scan.confidence,
    palette: scan.palette || [],
    products: product ? [{ product, score: scan.productPct / 100, pct: scan.productPct }] : [],
    saved: true
  }, lang);
}

export function renderHistory(history, lang = getLang()) {
  const box = $('historyList');
  const count = $('historyCount');
  const clearBtn = $('clearHistory');
  if (count) count.textContent = history.length ? t('historyCount', { n: history.length }) : '';
  if (clearBtn) clearBtn.hidden = !history.length;
  if (!box) return;
  if (!history.length) {
    box.innerHTML = `<div class="fd-history__empty">
      <span class="fd-history__emptyicon" aria-hidden="true">${icon('i-clock')}</span>
      <p>${esc(t('historyEmpty'))}</p>
    </div>`;
    return;
  }
  box.innerHTML = history.map((scan) => {
    const product = scan.product && PRODUCT_BY_ID[scan.product] ? PRODUCT_BY_ID[scan.product] : null;
    const pName = product ? (lang === 'it' ? product.it : product.en) : '';
    const when = new Date(scan.t || Date.now()).toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const swatches = (scan.palette || []).slice(0, 5).map((hex) => `<span class="fd-swatch fd-swatch--mini" style="--sw:${esc(hex)}" title="${esc(hex)}"></span>`).join('');
    return `<article class="fd-history__card" data-scan="${esc(scan.id)}">
      <button class="fd-history__main" type="button" data-view-scan="${esc(scan.id)}" aria-label="${esc(t('historyView'))}: ${esc(displayLabel(scan.topLabel, lang))}">
        <span class="fd-history__thumb">${scan.thumb ? `<img src="${esc(scan.thumb)}" alt="" loading="lazy">` : icon('i-tag')}</span>
        <span class="fd-history__body">
          <b>${esc(displayLabel(scan.topLabel, lang))}</b>
          <small>${esc(scan.topPct)}% · ${esc(when)}${pName ? ' · ' + esc(pName) : ''}</small>
          <span class="fd-history__swatches">${swatches}</span>
        </span>
      </button>
      <button class="fd-iconbtn" type="button" data-remove-scan="${esc(scan.id)}" title="${esc(t('removeScan'))}" aria-label="${esc(t('removeScan'))}">${icon('i-trash')}</button>
    </article>`;
  }).join('');
}

export function setHistoryVisible(visible) {
  const section = document.querySelector('.fd-history');
  if (section) section.hidden = !visible;
}

export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = t(el.dataset.i18n);
    if (value && value !== el.dataset.i18n) el.textContent = value;
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

export { STATE_ART };
