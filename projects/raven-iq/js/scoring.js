/**
 * Psychometric Scoring & Normative Estimation Engine
 * Standard IQ scale: Mean = 100, SD = 15, Range = [70, 145].
 *
 * Disclaimer: Educational & self-assessment estimate inspired by Raven's
 * Progressive Matrices (SPM/APM). Not a clinical diagnostic instrument.
 */

import { DOMAINS } from './engine.js';

export const AGE_GROUPS = [
  { id: '18-29', label: '18 – 29 years', offset: 0 },
  { id: 'under-18', label: 'Under 18', offset: 3 },
  { id: '30-44', label: '30 – 44 years', offset: 2 },
  { id: '45-59', label: '45 – 59 years', offset: 5 },
  { id: '60-plus', label: '60+ years', offset: 8 }
];

// Piecewise-linear calibrated psychometric lookup table mapping composite accuracy (0..1) -> IQ (SD=15)
const NORM_ANCHORS = [
  [0.000, 70],
  [0.125, 74],
  [0.250, 82],
  [0.375, 91],
  [0.500, 100],
  [0.625, 110],
  [0.750, 121],
  [0.850, 130],
  [0.930, 138],
  [1.000, 145]
];

/**
 * Abramowitz & Stegun 7.1.26 error function approximation (max error 1.5e-7).
 */
export function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-ax * ax);
  return sign * y;
}

/**
 * Standard normal CDF -> percentile (0.1 to 99.9).
 */
export function iqToPercentile(iq) {
  const z = (iq - 100) / 15;
  const pct = 0.5 * (1 + erf(z / Math.SQRT2)) * 100;
  return Math.max(0.1, Math.min(99.9, Math.round(pct * 10) / 10));
}

export function formatPercentile(p) {
  if (!Number.isInteger(p)) return `${p}%`;
  const mod100 = p % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${p}th`;
  const mod10 = p % 10;
  const suffix = mod10 === 1 ? 'st' : mod10 === 2 ? 'nd' : mod10 === 3 ? 'rd' : 'th';
  return `${p}${suffix}`;
}

export function classifyIQ(iq) {
  if (iq >= 130) {
    return {
      band: 'Very Superior',
      summary: 'Exceptional fluid reasoning and rapid abstraction across multi-rule and set-theoretic matrices.',
      color: '#34d399'
    };
  }
  if (iq >= 120) {
    return {
      band: 'Superior',
      summary: 'Strong abstract pattern recognition with high accuracy on dual-rule and logical transformation items.',
      color: '#38bdf8'
    };
  }
  if (iq >= 110) {
    return {
      band: 'High Average',
      summary: 'Above-average analytical deduction, particularly reliable on structural distributions and progressions.',
      color: '#818cf8'
    };
  }
  if (iq >= 90) {
    return {
      band: 'Average',
      summary: 'Solid general fluid intelligence aligned with the broad adult normative range.',
      color: '#f59e0b'
    };
  }
  if (iq >= 80) {
    return {
      band: 'Low Average',
      summary: 'Steady performance on foundational patterns; multi-rule synthesis and XOR rules offer high room for practice.',
      color: '#fb923c'
    };
  }
  return {
    band: 'Developing Range',
    summary: 'Foundational visual reasoning. Consider untimed Practice Mode to build familiarity with Raven matrix rules.',
    color: '#f87171'
  };
}

function interpolateNorm(scoreIndex) {
  const clamped = Math.max(0, Math.min(1, scoreIndex));
  for (let i = 1; i < NORM_ANCHORS.length; i++) {
    const [x0, y0] = NORM_ANCHORS[i - 1];
    const [x1, y1] = NORM_ANCHORS[i];
    if (clamped <= x1) {
      const t = (clamped - x0) / (x1 - x0);
      return y0 + t * (y1 - y0);
    }
  }
  return 145;
}

/**
 * Evaluate a completed assessment session.
 * @param {object} params
 * @param {Array} params.items - Array of Raven item objects
 * @param {Array<number|null>} params.answers - User selected option indices (0..7 or null)
 * @param {Array<number>} params.itemTimesMs - Time spent per item in milliseconds
 * @param {'standard'|'quick'|'practice'} params.mode
 * @param {string} params.ageGroup - One of AGE_GROUPS ids
 * @param {number} params.totalTimeMs - Total elapsed session time in milliseconds
 */
export function evaluateAssessment({
  items,
  answers,
  itemTimesMs = [],
  mode = 'standard',
  ageGroup = '18-29',
  totalTimeMs = 0
}) {
  const total = items.length;
  let correct = 0;
  let answered = 0;
  let earnedWeight = 0;
  let maxWeight = 0;

  const setStats = {
    1: { set: 1, label: 'Set I — Foundation', correct: 0, total: 0 },
    2: { set: 2, label: 'Set II — Relational', correct: 0, total: 0 },
    3: { set: 3, label: 'Set III — Analytic', correct: 0, total: 0 }
  };

  const domainStats = {};
  for (const key of Object.keys(DOMAINS)) {
    domainStats[key] = {
      ...DOMAINS[key],
      correct: 0,
      total: 0,
      accuracy: 0
    };
  }

  const itemResults = items.map((item, i) => {
    const chosen = typeof answers[i] === 'number' ? answers[i] : null;
    const isCorrect = chosen === item.answerIndex;
    const weight = 0.65 + (item.difficulty / 10) * 1.15;
    maxWeight += weight;
    if (chosen !== null) answered++;
    if (isCorrect) {
      correct++;
      earnedWeight += weight;
    }

    if (setStats[item.set]) {
      setStats[item.set].total++;
      if (isCorrect) setStats[item.set].correct++;
    }
    if (domainStats[item.domain]) {
      domainStats[item.domain].total++;
      if (isCorrect) domainStats[item.domain].correct++;
    }

    return {
      index: item.index,
      id: item.id,
      set: item.set,
      domain: item.domain,
      difficulty: item.difficulty,
      chosen,
      answerIndex: item.answerIndex,
      isCorrect,
      timeMs: itemTimesMs[i] || 0
    };
  });

  const rawRatio = total > 0 ? correct / total : 0;
  const weightedRatio = maxWeight > 0 ? earnedWeight / maxWeight : 0;
  const composite = 0.65 * weightedRatio + 0.35 * rawRatio;

  const baseIq = interpolateNorm(composite);
  const ageMeta = AGE_GROUPS.find((a) => a.id === ageGroup) || AGE_GROUPS[0];
  // Age adjustment fades smoothly near ceiling/floor so 0/36 stays near floor and 36/36 caps at 145
  const ageScale = Math.sin(Math.max(0, Math.min(1, rawRatio)) * Math.PI);
  const adjustedIq = Math.round(Math.max(70, Math.min(145, baseIq + ageMeta.offset * ageScale)));

  // Standard Error of Measurement (psychometric reliability)
  const reliability = mode === 'standard' ? 0.92 : mode === 'quick' ? 0.84 : 0.78;
  const sem = 15 * Math.sqrt(1 - reliability);
  const margin95 = Math.round(1.96 * sem);
  const ciLow = Math.max(70, adjustedIq - margin95);
  const ciHigh = Math.min(145, adjustedIq + margin95);

  const percentile = iqToPercentile(adjustedIq);
  const classification = classifyIQ(adjustedIq);
  const zScore = Math.round(((adjustedIq - 100) / 15) * 100) / 100;

  // Finalize domain accuracies
  const domains = Object.values(domainStats)
    .filter((d) => d.total > 0)
    .map((d) => ({
      ...d,
      accuracy: Math.round((d.correct / d.total) * 100)
    }));

  const sets = Object.values(setStats)
    .filter((s) => s.total > 0)
    .map((s) => ({
      ...s,
      accuracy: Math.round((s.correct / s.total) * 100)
    }));

  const avgTimeSec = total > 0 ? Math.round((totalTimeMs / total) / 100) / 10 : 0;

  return {
    iq: adjustedIq,
    ciLow,
    ciHigh,
    sem: Math.round(sem * 10) / 10,
    zScore,
    percentile,
    classification,
    rawScore: correct,
    totalItems: total,
    answeredCount: answered,
    accuracyPct: Math.round(rawRatio * 100),
    weightedPct: Math.round(weightedRatio * 100),
    ageGroup: ageMeta.id,
    ageLabel: ageMeta.label,
    mode,
    totalTimeMs,
    avgTimeSec,
    sets,
    domains,
    itemResults,
    completedAt: new Date().toISOString()
  };
}

/**
 * Render an interactive SVG Normal Distribution (Bell Curve) highlighting the user's IQ and 95% CI.
 */
export function renderBellCurveSVG(iq, ciLow, ciHigh) {
  const W = 560;
  const H = 190;
  const padL = 34;
  const padR = 34;
  const baseY = 148;
  const peakH = 112;
  const minIQ = 55;
  const maxIQ = 145;

  const xOf = (val) => padL + ((val - minIQ) / (maxIQ - minIQ)) * (W - padL - padR);
  const yOf = (val) => {
    const z = (val - 100) / 15;
    return baseY - Math.exp(-0.5 * z * z) * peakH;
  };

  // Full curve polyline
  const curvePts = [];
  for (let v = minIQ; v <= maxIQ; v += 1) {
    curvePts.push(`${xOf(v).toFixed(1)},${yOf(v).toFixed(1)}`);
  }

  // Shaded area up to user's IQ (percentile area)
  const fillPts = [`${xOf(minIQ).toFixed(1)},${baseY}`];
  const clampedIq = Math.max(minIQ, Math.min(maxIQ, iq));
  for (let v = minIQ; v <= clampedIq; v += 1) {
    fillPts.push(`${xOf(v).toFixed(1)},${yOf(v).toFixed(1)}`);
  }
  fillPts.push(`${xOf(clampedIq).toFixed(1)},${baseY}`);

  // 95% CI band
  const ciPts = [`${xOf(ciLow).toFixed(1)},${baseY}`];
  for (let v = ciLow; v <= ciHigh; v += 1) {
    ciPts.push(`${xOf(v).toFixed(1)},${yOf(v).toFixed(1)}`);
  }
  ciPts.push(`${xOf(ciHigh).toFixed(1)},${baseY}`);

  const ticks = [70, 85, 100, 115, 130, 145];
  const tickMarkup = ticks.map((t) => {
    const x = xOf(t).toFixed(1);
    const sd = (t - 100) / 15;
    const sdLabel = sd === 0 ? 'μ' : `${sd > 0 ? '+' : ''}${sd}σ`;
    return `
      <line x1="${x}" y1="${baseY}" x2="${x}" y2="${yOf(t).toFixed(1)}" stroke="var(--line-soft)" stroke-dasharray="3 3"/>
      <text x="${x}" y="${baseY + 18}" text-anchor="middle" fill="var(--text-muted)" font-size="11" font-family="ui-monospace, monospace">${t}</text>
      <text x="${x}" y="${baseY + 32}" text-anchor="middle" fill="var(--text-dim)" font-size="10" font-family="ui-sans-serif, system-ui, sans-serif">${sdLabel}</text>
    `;
  }).join('');

  const mx = xOf(clampedIq).toFixed(1);
  const my = yOf(clampedIq).toFixed(1);
  const badgeX = Math.max(padL + 36, Math.min(W - padR - 36, parseFloat(mx))).toFixed(1);

  return `
    <svg class="bell-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="IQ normal distribution curve centered at 100 with standard deviation 15, marking score ${iq}">
      <defs>
        <linearGradient id="bell-fill" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.08"/>
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.32"/>
        </linearGradient>
      </defs>
      <polygon points="${fillPts.join(' ')}" fill="url(#bell-fill)"/>
      <polygon points="${ciPts.join(' ')}" fill="var(--accent-warm)" opacity="0.24"/>
      <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="var(--line-strong)" stroke-width="1.4"/>
      ${tickMarkup}
      <polyline points="${curvePts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round"/>
      <line x1="${mx}" y1="${baseY}" x2="${mx}" y2="${Math.max(24, parseFloat(my) - 10).toFixed(1)}" stroke="var(--accent-warm)" stroke-width="2.2"/>
      <circle cx="${mx}" cy="${my}" r="5.5" fill="var(--accent-warm)" stroke="var(--bg-card)" stroke-width="2.2"/>
      <rect x="${(parseFloat(badgeX) - 34).toFixed(1)}" y="4" width="68" height="22" rx="11" fill="var(--accent-warm)"/>
      <text x="${badgeX}" y="19" text-anchor="middle" fill="#0b0f17" font-size="11.5" font-weight="700" font-family="ui-monospace, monospace">IQ ${iq}</text>
    </svg>
  `;
}
