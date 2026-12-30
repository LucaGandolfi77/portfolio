/* People Simulator 3D — SVG / DOM charts with local icons */
import { ACTIVITIES } from './config.js';
import { dominant } from './model.js';
import { iconSvg } from './icons.js';
import { t, getLang } from './i18n.js';

const COLORS = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a.color]));
const ACT_BY_ID = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a]));

export function activityBars(mix, lang = 'en') {
  const top = dominant(mix);
  return Object.entries(mix)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => {
      const a = ACT_BY_ID[k];
      const label = a ? (lang === 'it' ? a.it : a.en) : k;
      return `<div class="bar-row${k === top ? ' is-top' : ''}" data-k="${k}">
        <span class="bar-ico" style="color:${COLORS[k] || '#22d3ee'}">${iconSvg(a ? a.icon : 'act-home')}</span>
        <span class="bar-name">${label}</span>
        <span class="bar-track"><i style="width:${Math.max(0, Math.min(100, v))}%;background:${COLORS[k] || '#22d3ee'}"></i></span>
        <b class="bar-val">${v}%</b>
      </div>`;
    }).join('');
}

export function donut(mix, size = 132) {
  const r = size / 2 - 12;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const arcs = Object.entries(mix).filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => {
      const len = Math.max(0, circ * v / 100 - 1.5);
      const el = `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${COLORS[k] || '#22d3ee'}"
        stroke-width="13" stroke-linecap="round" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${c} ${c})"/>`;
      offset += circ * v / 100;
      return el;
    }).join('');
  const d = dominant(mix);
  const lang = getLang();
  const act = ACT_BY_ID[d];
  const label = (act ? (lang === 'it' ? act.it : act.en) : d).toUpperCase();
  return `<svg viewBox="0 0 ${size} ${size}" class="donut-svg" role="img" aria-label="${t('sectors')}">
    <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--ps-track)" stroke-width="13"/>
    ${arcs}
    <text x="${c}" y="${c + 2}" text-anchor="middle" class="donut-pct">${mix[d] || 0}%</text>
    <text x="${c}" y="${c + 18}" text-anchor="middle" class="donut-label">${label}</text>
  </svg>`;
}

export function sparkline(series, key = 'work', w = 280, h = 62) {
  const vals = series.map((s) => s.metrics[key] || s.mix[key] || 0);
  const max = Math.max(1, ...vals);
  const min = Math.min(0, ...vals);
  const pts = vals.map((v, i) => {
    const x = (i / Math.max(1, vals.length - 1)) * w;
    const y = h - ((v - min) / (max - min || 1)) * (h - 10) - 5;
    return [x, y];
  });
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w} ${h} L0 ${h} Z`;
  const last = pts[pts.length - 1] || [w, h / 2];
  return `<svg viewBox="0 0 ${w} ${h}" class="spark" preserveAspectRatio="none" role="img" aria-label="${t('spark24')}">
    <defs>
      <linearGradient id="psSparkFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="var(--ps-cyan)" stop-opacity=".34"/>
        <stop offset="1" stop-color="var(--ps-cyan)" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path d="${area}" fill="url(#psSparkFill)"/>
    <path d="${line}" fill="none" stroke="var(--ps-cyan)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.2" fill="var(--ps-cyan)" stroke="var(--ps-surface-solid)" stroke-width="1.6"/>
  </svg>`;
}

export function dayStrip(series, lang = 'en') {
  return series.map((s, i) => {
    const a = ACT_BY_ID[s.dominant];
    const name = a ? (lang === 'it' ? a.it : a.en) : s.dominant;
    const label = `${String(s.hour).padStart(2, '0')}:00 · ${name} · ${s.mix[s.dominant]}%`;
    return `<button type="button" class="day-cell${i === 0 ? ' is-now' : ''}" data-idx="${i}" data-h="${s.hour}" title="${label}" aria-label="${label}">
      <b>${String(s.hour).padStart(2, '0')}</b>
      <span class="day-ico" style="color:${COLORS[s.dominant] || 'var(--ps-cyan)'}">${iconSvg(a ? a.icon : 'act-home')}</span>
      <small>${i === 0 ? t('now') : name}</small>
    </button>`;
  }).join('');
}
