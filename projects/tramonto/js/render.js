/* Sunset Compass — theme, vector fallback, AR overlay and timeline renderers */

import { PHASES } from './config.js';
import { t } from './i18n.js';
import { compassPoint } from './compass.js';

const C = 200;
const R = 158;

function polar(radius, deg) {
  const rad = (deg - 90) * Math.PI / 180;
  return { x: C + radius * Math.cos(rad), y: C + radius * Math.sin(rad) };
}

/* ---------- dynamic theme ---------- */
export function applyTheme(phase) {
  const key = PHASES[phase] ? phase : 'night';
  const p = PHASES[key];
  document.documentElement.dataset.phase = key;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', p.meta);
  return key;
}

/* ---------- stars ---------- */
export function createStars(container, count = 110) {
  if (!container) return;
  let html = '';
  for (let i = 0; i < count; i += 1) {
    const x = (i * 137.5 + 3) % 100;
    const y = (i * 61.8 + (i % 7) * 11) % 68;
    const size = i % 13 === 0 ? 3.4 : i % 5 === 0 ? 2.4 : 1.5;
    const delay = ((i * 0.37) % 4).toFixed(2);
    const dur = (2.6 + (i % 5) * 0.7).toFixed(1);
    html += `<i class="star" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;width:${size}px;height:${size}px;animation-delay:${delay}s;animation-duration:${dur}s"></i>`;
  }
  container.innerHTML = html;
}

/* ---------- vector fallback compass (when WebGL/GLB is unavailable) ---------- */
export function renderFallbackCompass(svgEl, { sunAz, sunAlt, obstacle, heading, phase }) {
  if (!svgEl) return;
  const p = PHASES[phase] || PHASES.night;
  const accent = p.accent;
  let svg = `<defs>
    <radialGradient id="f-dial" cx="45%" cy="38%" r="70%">
      <stop offset="0%" stop-color="rgba(255,255,255,.14)"/>
      <stop offset="60%" stop-color="rgba(12,18,38,.35)"/>
      <stop offset="100%" stop-color="rgba(3,5,18,.78)"/>
    </radialGradient>
    <linearGradient id="f-bezel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffe4b5"/>
      <stop offset="48%" stop-color="rgba(150,120,90,.35)"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity=".75"/>
    </linearGradient>
    <radialGradient id="f-sun">
      <stop offset="0%" stop-color="#fff8e0"/>
      <stop offset="48%" stop-color="#ffd166"/>
      <stop offset="100%" stop-color="#ff8c42"/>
    </radialGradient>
    <filter id="f-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="6" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>`;

  svg += `<circle cx="${C}" cy="${C}" r="188" fill="url(#f-bezel)" opacity=".55"/>
    <circle cx="${C}" cy="${C}" r="180" fill="none" stroke="${accent}" stroke-opacity=".55" stroke-width="1.4"/>
    <circle cx="${C}" cy="${C}" r="${R + 8}" fill="url(#f-dial)" stroke="rgba(255,255,255,.16)" stroke-width="1"/>`;

  for (let deg = 0; deg < 360; deg += 5) {
    const major = deg % 30 === 0;
    const medium = deg % 10 === 0;
    const len = major ? 15 : medium ? 9 : 5;
    const a = polar(R, deg);
    const b = polar(R - len, deg);
    const color = major ? (deg === 0 ? accent : p.txt) : 'rgba(255,255,255,.38)';
    svg += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${color}" stroke-opacity="${major ? 0.95 : 0.6}" stroke-width="${major ? 2.4 : 1}" stroke-linecap="round"/>`;
  }

  [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([label, deg]) => {
    const q = polar(R - 34, deg);
    svg += `<text x="${q.x.toFixed(1)}" y="${q.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" fill="${deg === 0 ? accent : p.txt}" font-size="${deg === 0 ? 22 : 16}" font-weight="800" opacity="${deg === 0 ? 1 : .78}">${label}</text>`;
  });

  const pathStart = polar(R - 52, -76);
  const pathEnd = polar(R - 52, 76);
  svg += `<path d="M ${pathStart.x.toFixed(1)} ${pathStart.y.toFixed(1)} A ${R - 52} ${R - 52} 0 0 1 ${pathEnd.x.toFixed(1)} ${pathEnd.y.toFixed(1)}" fill="none" stroke="${accent}" stroke-opacity=".34" stroke-width="1.6" stroke-dasharray="3 7"/>`;

  if (obstacle) {
    const o = polar(R - 30, obstacle.azimuth - heading);
    svg += `<circle cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="16" fill="none" stroke="#ff6b8b" stroke-opacity=".4" class="pulse-ring"/>
      <circle cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="8" fill="rgba(255,107,139,.22)" stroke="#ff6b8b" stroke-width="2"/>
      <text x="${o.x.toFixed(1)}" y="${(o.y + 23).toFixed(1)}" text-anchor="middle" fill="#ff8fa3" font-size="10" font-weight="700">${Math.round(obstacle.altitude)}°</text>`;
  }

  if (sunAlt > -7) {
    const s = polar(R - 30, sunAz - heading);
    const opacity = sunAlt > 0 ? 1 : Math.max(0.25, 1 + sunAlt / 7);
    svg += `<g opacity="${opacity}">
      <circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="27" fill="${accent}" opacity=".16" filter="url(#f-glow)"/>
      <circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="13" fill="url(#f-sun)" filter="url(#f-glow)"/>
      <circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="13" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1"/>
    </g>
    <text x="${s.x.toFixed(1)}" y="${(s.y + 32).toFixed(1)}" text-anchor="middle" fill="${p.accent}" font-size="10" font-weight="700">${Math.round(sunAlt)}° · ${compassPoint(sunAz)}</text>`;
  }

  svg += `<g filter="url(#f-glow)"><polygon points="${C},${C - R + 20} ${C - 8},${C - R + 2} ${C + 8},${C - R + 2}" fill="${accent}"/></g>
    <line x1="${C}" y1="${C - R + 24}" x2="${C}" y2="${C + R - 24}" stroke="${accent}" stroke-opacity=".14" stroke-width="1"/>
    <circle cx="${C}" cy="${C}" r="25" fill="rgba(4,7,20,.86)" stroke="${accent}" stroke-opacity=".6" stroke-width="1.5"/>
    <text x="${C}" y="${C - 2}" text-anchor="middle" fill="${p.txt}" font-size="14" font-weight="800" font-family="ui-monospace,monospace">${String(Math.round(heading)).padStart(3, '0')}°</text>
    <text x="${C}" y="${C + 13}" text-anchor="middle" fill="${p.dim}" font-size="8" font-weight="700" letter-spacing="1">HDG</text>`;

  svgEl.innerHTML = svg;
}

/* ---------- camera AR overlay ---------- */
export function renderAR(svgEl, { points, obstacles, heading, phase, w, h }) {
  if (!svgEl) return;
  const p = PHASES[phase] || PHASES.night;
  const accent = p.accent;
  let svg = `<defs>
    <linearGradient id="ar-path" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0%" stop-color="#ff6b8b"/><stop offset="52%" stop-color="#ffd166"/><stop offset="100%" stop-color="${accent}"/>
    </linearGradient>
    <filter id="ar-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>`;

  const m = 20;
  const len = 28;
  const corners = [
    `M ${m} ${m + len} L ${m} ${m} L ${m + len} ${m}`,
    `M ${w - m - len} ${m} L ${w - m} ${m} L ${w - m} ${m + len}`,
    `M ${m} ${h - m - len} L ${m} ${h - m} L ${m + len} ${h - m}`,
    `M ${w - m - len} ${h - m} L ${w - m} ${h - m} L ${w - m} ${h - m - len}`
  ];
  corners.forEach((d) => { svg += `<path d="${d}" fill="none" stroke="rgba(255,255,255,.58)" stroke-width="2.2" stroke-linecap="round"/>`; });
  svg += `<circle cx="${w / 2}" cy="${h / 2}" r="4" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.2"/>
    <line x1="${w / 2 - 16}" y1="${h / 2}" x2="${w / 2 - 7}" y2="${h / 2}" stroke="rgba(255,255,255,.45)" stroke-width="1.2"/>
    <line x1="${w / 2 + 7}" y1="${h / 2}" x2="${w / 2 + 16}" y2="${h / 2}" stroke="rgba(255,255,255,.45)" stroke-width="1.2"/>`;

  if (points.length > 1) {
    const d = points.map((pt, i) => `${i ? 'L' : 'M'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
    svg += `<path d="${d}" fill="none" stroke="url(#ar-path)" stroke-width="3.2" stroke-linecap="round" stroke-opacity=".88" stroke-dasharray="8 6" filter="url(#ar-glow)"/>`;
    points.forEach((pt) => {
      if (pt.isNow) return;
      svg += `<circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="3.4" fill="#ffd166" opacity=".7"/>`;
    });
  }
  const now = points.find((pt) => pt.isNow);
  if (now) {
    svg += `<circle cx="${now.x.toFixed(1)}" cy="${now.y.toFixed(1)}" r="28" fill="${accent}" opacity=".18" filter="url(#ar-glow)"/>
      <circle cx="${now.x.toFixed(1)}" cy="${now.y.toFixed(1)}" r="11" fill="#ffd166" filter="url(#ar-glow)"/>
      <circle cx="${now.x.toFixed(1)}" cy="${now.y.toFixed(1)}" r="19" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" class="pulse-ring"/>
      <rect x="${(now.x - 28).toFixed(1)}" y="${(now.y + 20).toFixed(1)}" width="56" height="22" rx="11" fill="rgba(7,9,26,.68)" stroke="rgba(255,255,255,.18)"/>
      <text x="${now.x.toFixed(1)}" y="${(now.y + 35).toFixed(1)}" text-anchor="middle" fill="#ffe8b8" font-size="10" font-weight="800">${t('now')} · ${Math.round(now.alt)}°</text>`;
  }

  obstacles.forEach((obs) => {
    const pos = screenPos(obs.azimuth, obs.altitude, heading, w, h);
    if (!pos) return;
    svg += `<circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="14" fill="rgba(255,107,139,.16)" stroke="#ff6b8b" stroke-width="1.6"/>
      <path d="M ${(pos.x - 4).toFixed(1)} ${(pos.y - 4).toFixed(1)} L ${(pos.x + 4).toFixed(1)} ${(pos.y + 4).toFixed(1)} M ${(pos.x + 4).toFixed(1)} ${(pos.y - 4).toFixed(1)} L ${(pos.x - 4).toFixed(1)} ${(pos.y + 4).toFixed(1)}" stroke="#ff8fa3" stroke-width="2" stroke-linecap="round"/>
      <rect x="${(pos.x - 18).toFixed(1)}" y="${(pos.y + 18).toFixed(1)}" width="36" height="18" rx="9" fill="rgba(7,9,26,.68)" stroke="rgba(255,107,139,.32)"/>
      <text x="${pos.x.toFixed(1)}" y="${(pos.y + 30.5).toFixed(1)}" text-anchor="middle" fill="#ffa8b6" font-size="9" font-weight="800">${Math.round(obs.altitude)}°</text>`;
  });

  svgEl.innerHTML = svg;
}

function screenPos(az, alt, heading, w, h) {
  let rel = az - heading;
  rel = ((rel + 180) % 360 + 360) % 360 - 180;
  if (Math.abs(rel) > 30) return null;
  return { x: (rel / 30) * (w / 2) + w / 2, y: h - ((alt + 10) / 70) * h };
}

/* ---------- timeline ---------- */
export function renderTimeline(container, data) {
  if (!container) return;
  const { timeline, times } = data;
  let html = `<div class="trail-hero">
    <div class="trail-hero-main">
      <span class="trail-hero-label">${t('sunset')}</span>
      <strong class="trail-hero-time">${times.sunset.string}</strong>
      <span class="trail-hero-sub">${t('sunrise')} ${times.sunrise.string} · ${t('declination')} ${Math.round(times.declination)}°</span>
    </div>
    <div class="trail-hero-badge" aria-hidden="true">
      <svg viewBox="0 0 64 64"><circle cx="32" cy="40" r="14" fill="none" stroke="currentColor" stroke-width="3"/><path d="M8 46h48M14 54h36M32 8v8M12 16l6 6M52 16l-6 6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>
    </div>
  </div>`;

  timeline.forEach((row) => {
    const altPct = Math.max(0, Math.min(100, ((row.altitude + 10) / 70) * 100));
    const azPct = (row.azimuth / 360) * 100;
    const up = row.altitude > 0;
    const pills = [];
    if (row.event) pills.push(`<span class="event-pill ${row.eventClass || ''}">${row.event}</span>`);
    if (row.belowObstacle) pills.push(`<span class="event-pill danger">${t('belowObstacle')}</span>`);
    html += `<div class="trail-row ${row.isNow ? 'now' : ''} ${up ? '' : 'down'}">
      <span class="trail-time">${row.isNow ? t('now') : row.time}</span>
      <div class="trail-track" aria-hidden="true">
        <div class="trail-fill" style="width:${altPct.toFixed(1)}%"></div>
        <span class="trail-marker" style="left:${azPct.toFixed(1)}%"></span>
      </div>
      <span class="trail-data"><b>${Math.round(row.azimuth)}°</b> ${row.compassPoint}</span>
      <span class="trail-alt ${up ? 'up' : ''}">${up ? '▲' : '▼'}${Math.abs(Math.round(row.altitude))}°</span>
      <span class="trail-events">${pills.join('')}</span>
    </div>`;
  });
  container.innerHTML = html;
}

/* ---------- countdown ring ---------- */
export function setCountdownRing(el, ratio) {
  if (!el) return;
  const circumference = 2 * Math.PI * 52;
  el.style.strokeDasharray = String(circumference);
  el.style.strokeDashoffset = String(circumference * (1 - Math.max(0, Math.min(1, ratio))));
}
