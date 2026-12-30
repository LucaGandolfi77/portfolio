/* AlcoTracker — pharmacokinetic model (Widmark + Watson)
 * Pure ES module, deterministic and testable in Node and the browser.
 *
 * Units: BAC in g/L, ethanol grams, volume litres, time milliseconds.
 * Two compartments: stomach → blood, with saturable meal-delayed absorption
 * (first-order) and zero-order hepatic elimination (beta g/L/h).
 */

export const APP_ID = 'alcohol-tracker';
export const ETH = 0.789;                    // ethanol density g/mL
export const BLOOD_WATER = 0.8;              // water fraction of whole blood
export const MIN_TBW = Object.freeze({ male: 30, female: 23 });
export const BETA = Object.freeze({ slow: 0.10, medium: 0.15, fast: 0.20 }); // g/L/h
export const LEGAL_LIMIT = 0.5;              // g/L (Italy, standard licence)
export const LIMIT_PROFILES = Object.freeze([
  { id: 'standard', value: 0.5 },
  { id: 'zero', value: 0.0 }
]);
export const UA = 12;                        // g of ethanol per Italian alcohol unit
export const KA_EMPTY = 6.0;                 // absorption rate constant, empty stomach (/h)
export const KA_FED = 2.0;                   // absorption rate constant, full stomach (/h)
export const MAX_HOURS = 72;                 // horizon after the last logged event
export const MAX_BAC = 4;                    // display/simulation cap (g/L)
export const BAC_ZERO = 0.005;               // below this the estimate reads 0.00
export const STEP_MS = 15000;                // base simulation grid
export const MAX_POINTS = 20000;             // safety cap for very distant events
export const MAX_ITEMS = 500;

export const DEFAULT_PROFILE = Object.freeze({
  sex: 'male',
  weight: 70,
  height: 175,
  age: 30,
  metab: 'medium'
});

export const PROFILE_BOUNDS = Object.freeze({
  weight: [30, 250],
  height: [120, 220],
  age: [1, 110]
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function toMs(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  return NaN;
}

export function normalizeLimit(value) {
  return Number(value) === 0 ? 0 : LEGAL_LIMIT;
}

/* Field-level validation used by the profile form. Returns stable error codes. */
export function profileErrors(profile) {
  const src = profile && typeof profile === 'object' ? profile : {};
  const errors = {};
  const weight = Number(src.weight);
  const height = Number(src.height);
  const age = Number(src.age);
  if (src.sex !== 'male' && src.sex !== 'female') errors.sex = 'invalid';
  if (!Number.isFinite(weight) || weight < PROFILE_BOUNDS.weight[0] || weight > PROFILE_BOUNDS.weight[1]) errors.weight = 'range';
  if (!Number.isFinite(height) || height < PROFILE_BOUNDS.height[0] || height > PROFILE_BOUNDS.height[1]) errors.height = 'range';
  if (!Number.isFinite(age) || !Number.isInteger(age) || age < PROFILE_BOUNDS.age[0] || age > PROFILE_BOUNDS.age[1]) errors.age = 'range';
  if (!Object.prototype.hasOwnProperty.call(BETA, src.metab)) errors.metab = 'invalid';
  return errors;
}

/* Safe values for the model. Invalid values fall back to the reference profile. */
export function normalizeProfile(profile) {
  const src = profile && typeof profile === 'object' ? profile : {};
  const pick = (value, [min, max], fallback) => {
    const num = Number(value);
    return Number.isFinite(num) && num >= min && num <= max ? num : fallback;
  };
  return {
    sex: src.sex === 'female' ? 'female' : 'male',
    weight: pick(src.weight, PROFILE_BOUNDS.weight, DEFAULT_PROFILE.weight),
    height: pick(src.height, PROFILE_BOUNDS.height, DEFAULT_PROFILE.height),
    age: pick(src.age, PROFILE_BOUNDS.age, DEFAULT_PROFILE.age),
    metab: Object.prototype.hasOwnProperty.call(BETA, src.metab) ? src.metab : DEFAULT_PROFILE.metab
  };
}

/* grams of pure ethanol: volume(ml) × ABV(%) × density */
export function grams(vol, abv) {
  const v = Number(vol);
  const a = Number(abv);
  if (!Number.isFinite(v) || !Number.isFinite(a) || v <= 0 || a <= 0) return 0;
  return v * (clamp(a, 0, 100) / 100) * ETH;
}

/* Watson (1980) total body water, litres. The female equation has no age term. */
export function watsonTBW(sex, kg, cm, age) {
  const weight = Number(kg);
  const height = Number(cm);
  const years = Number(age);
  if (![weight, height, years].every(Number.isFinite)) return NaN;
  if (sex === 'female') return -2.097 + 0.1069 * height + 0.2466 * weight;
  return 2.447 - 0.09516 * years + 0.1074 * height + 0.3362 * weight;
}

/* Apparent volume of distribution for ethanol, litres: Vd = TBW / 0.8. */
export function estimateVd(profile) {
  const p = normalizeProfile(profile);
  const tbw = Math.max(MIN_TBW[p.sex], watsonTBW(p.sex, p.weight, p.height, p.age));
  return tbw / BLOOD_WATER;
}

/* Meal factor: 1.0 = empty, 0.6 = abundant → strength 0…1. */
export function mealStrength(foodFactor) {
  const f = Number(foodFactor);
  if (!Number.isFinite(f)) return 0;
  const strength = (1 - clamp(f, 0.6, 1)) / 0.4;
  return Math.round(strength * 1e6) / 1e6;
}

export function mealTauMin(foodFactor) {
  return 60 + 120 * mealStrength(foodFactor);
}

/* Stomach fullness 0…1 at time t from all meals eaten up to t (superposition, capped). */
export function fullnessAt(t, foods) {
  const ms = toMs(t);
  if (!Number.isFinite(ms) || !Array.isArray(foods)) return 0;
  let sum = 0;
  for (const f of foods) {
    if (!f || !f.food) continue;
    const ft = toMs(f.t);
    if (!Number.isFinite(ft)) continue;
    const dt = (ms - ft) / 60000;
    if (dt < 0) continue;
    const s = mealStrength(f.foodFactor);
    if (s <= 0) continue;
    sum += s * Math.exp(-dt / mealTauMin(f.foodFactor));
  }
  return Math.min(1, sum);
}

/* Instantaneous absorption rate constant (/h): 2/h full stomach → 6/h empty. */
export function absorptionPerHour(t, foods) {
  const full = fullnessAt(t, foods);
  return KA_FED + (KA_EMPTY - KA_FED) * (1 - full);
}

function normalizeSimItems(items) {
  const drinks = [];
  const foods = [];
  const list = Array.isArray(items) ? items : [];
  let lastEvent = -Infinity;
  for (let i = 0; i < list.length; i += 1) {
    const it = list[i];
    if (!it || typeof it !== 'object') continue;
    const ts = toMs(it.t);
    if (!Number.isFinite(ts)) continue;
    if (ts > lastEvent) lastEvent = ts;
    if (it.food) {
      const f = Number(it.foodFactor);
      foods.push({ t: ts, food: true, foodFactor: Number.isFinite(f) ? clamp(f, 0.6, 1) : 0.8, idx: i });
    } else {
      const g = Number(it.grams);
      if (Number.isFinite(g) && g > 0) drinks.push({ t: ts, grams: g, idx: i });
    }
  }
  drinks.sort((a, b) => a.t - b.t || a.idx - b.idx);
  foods.sort((a, b) => a.t - b.t || a.idx - b.idx);
  return { drinks, foods, lastEvent };
}

/* Event-aware simulation. Samples are dense (base 15 s) and include exact drink times. */
export function simulate(items, profile, options = {}) {
  const p = normalizeProfile(profile);
  const vd = estimateVd(p);
  const beta = BETA[p.metab] || BETA.medium;
  const { drinks, foods, lastEvent } = normalizeSimItems(items);
  const totalGrams = drinks.reduce((sum, d) => sum + d.grams, 0);
  if (!drinks.length) {
    return {
      curve: [], vd, beta, totalGrams: 0, capped: false, horizonReached: false,
      start: null, end: null, drinks: [], foods
    };
  }
  const start = drinks[0].t;
  const maxEnd = lastEvent + MAX_HOURS * 3600000;
  const requestedStep = Number(options.stepMs);
  let step = Number.isFinite(requestedStep) && requestedStep >= 1000 ? requestedStep : STEP_MS;
  if ((maxEnd - start) / step > MAX_POINTS) {
    step = Math.ceil((maxEnd - start) / MAX_POINTS);
  }

  const curve = [];
  const stomach = [];
  let bIdx = 0;
  let blood = 0;
  let zeroSince = null;
  let capped = false;
  let t = start;
  let guard = 0;

  const pushSample = () => {
    let bac = blood / vd;
    if (bac > MAX_BAC) {
      bac = MAX_BAC;
      capped = true;
    }
    if (bac < 0) bac = 0;
    curve.push({ t: new Date(t), bac });
  };

  while (t <= maxEnd + 1e-6 && guard < MAX_POINTS + 100) {
    guard += 1;
    while (bIdx < drinks.length && drinks[bIdx].t <= t + 1e-6) {
      stomach.push({ grams: drinks[bIdx].grams });
      bIdx += 1;
    }
    pushSample();

    const allAdded = bIdx >= drinks.length;
    const empty = stomach.every((b) => b.grams <= 1e-4);
    if (allAdded && empty && blood <= 1e-4) {
      if (zeroSince === null) zeroSince = t;
      if (t - zeroSince >= 3600000) break;
    } else {
      zeroSince = null;
    }
    if (t >= maxEnd) break;

    const gridNext = start + (Math.floor((t - start) / step + 1e-9) + 1) * step;
    const nextBolus = bIdx < drinks.length ? drinks[bIdx].t : Infinity;
    let nextT = Math.min(gridNext, nextBolus, maxEnd);
    if (!(nextT > t)) nextT = Math.min(t + step, maxEnd);
    const dtMs = nextT - t;
    if (!(dtMs > 0)) break;

    const minutes = dtMs / 60000;
    const kaPerMin = absorptionPerHour(t + dtMs / 2, foods) / 60;
    let absorbed = 0;
    for (const b of stomach) {
      if (b.grams <= 0) continue;
      const portion = b.grams * (1 - Math.exp(-kaPerMin * minutes));
      b.grams -= portion;
      absorbed += portion;
    }
    blood += absorbed;
    blood -= Math.min(blood, beta * vd * (minutes / 60));
    if (blood < 1e-12) blood = 0;
    t = nextT;
  }

  const emptyLeft = stomach.some((b) => b.grams > 1e-3) || bIdx < drinks.length || blood > 1e-3;
  return {
    curve,
    vd,
    beta,
    totalGrams,
    capped,
    horizonReached: emptyLeft,
    start: new Date(start),
    end: curve.length ? new Date(curve[curve.length - 1].t) : null,
    drinks,
    foods
  };
}

export function buildCurve(items, profile, options = {}) {
  return simulate(items, profile, options).curve;
}

export function findPoint(curve, ms) {
  const n = curve.length;
  if (!n) return null;
  const first = toMs(curve[0].t);
  const last = toMs(curve[n - 1].t);
  if (ms <= first) return { a: curve[0], b: curve[0], f: 0 };
  if (ms >= last) return { a: curve[n - 1], b: curve[n - 1], f: 0 };
  let lo = 0;
  let hi = n - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (toMs(curve[mid].t) <= ms) lo = mid;
    else hi = mid;
  }
  const a = curve[lo];
  const b = curve[hi];
  const span = toMs(b.t) - toMs(a.t) || 1;
  return { a, b, f: (ms - toMs(a.t)) / span };
}

export function bacAt(curve, date) {
  if (!curve || !curve.length) return 0;
  const ms = toMs(date);
  if (!Number.isFinite(ms)) return 0;
  const first = toMs(curve[0].t);
  const last = toMs(curve[curve.length - 1].t);
  if (ms < first || ms > last) return 0;
  const p = findPoint(curve, ms);
  return p.a.bac + (p.b.bac - p.a.bac) * p.f;
}

function crossings(curve, level) {
  const out = [];
  if (!curve || curve.length < 2) return out;
  const lvl = Number(level);
  if (!Number.isFinite(lvl)) return out;
  for (let i = 1; i < curve.length; i += 1) {
    const a = curve[i - 1];
    const b = curve[i];
    if (a.bac > lvl && b.bac <= lvl) {
      const denom = a.bac - b.bac || 1;
      const f = clamp((a.bac - lvl) / denom, 0, 1);
      out.push(toMs(a.t) + (toMs(b.t) - toMs(a.t)) * f);
    }
  }
  return out;
}

export function crossing(curve, level) {
  const list = crossings(curve, level);
  return list.length ? new Date(list[0]) : null;
}

/* First downward crossing at or after `after`. */
export function firstBelowAfter(curve, level, after) {
  const from = after == null ? -Infinity : toMs(after);
  if (Number.isNaN(from)) return null;
  for (const at of crossings(curve, level)) {
    if (at >= from - 1e-6) return new Date(at);
  }
  return null;
}

/* Last downward crossing at or after `after`: from here BAC stays below the level. */
export function finalBelowAfter(curve, level, after) {
  const from = after == null ? -Infinity : toMs(after);
  if (Number.isNaN(from)) return null;
  let found = null;
  for (const at of crossings(curve, level)) {
    if (at >= from - 1e-6) found = at;
  }
  return found === null ? null : new Date(found);
}

/* Compatibility aliases used by older callers and tests. */
export const nextCrossing = firstBelowAfter;
export const lastCrossing = finalBelowAfter;

/* Intervals where BAC is above `level`, intersected with times after `after`. */
export function aboveWindows(curve, level, after) {
  const lvl = Number(level);
  const afterMs = after == null ? -Infinity : toMs(after);
  if (!curve || curve.length < 2 || !Number.isFinite(lvl) || Number.isNaN(afterMs)) return [];
  const raw = [];
  let open = null;
  const first = curve[0];
  let prev = first;
  let prevMs = toMs(first.t);
  if (first.bac > lvl) {
    open = { start: prevMs, peakMs: prevMs, peakBac: first.bac };
  }
  for (let i = 1; i < curve.length; i += 1) {
    const cur = curve[i];
    const curMs = toMs(cur.t);
    if (!open) {
      if (prev.bac <= lvl && cur.bac > lvl) {
        const span = (cur.bac - prev.bac) || 1;
        const f = clamp((lvl - prev.bac) / span, 0, 1);
        open = { start: prevMs + (curMs - prevMs) * f, peakMs: curMs, peakBac: cur.bac };
      }
    } else {
      if (cur.bac > open.peakBac) {
        open.peakBac = cur.bac;
        open.peakMs = curMs;
      }
      if (cur.bac <= lvl) {
        const span = (prev.bac - cur.bac) || 1;
        const f = clamp((prev.bac - lvl) / span, 0, 1);
        open.end = prevMs + (curMs - prevMs) * f;
        raw.push(open);
        open = null;
      }
    }
    prev = cur;
    prevMs = curMs;
  }
  if (open) {
    open.end = null;
    raw.push(open);
  }
  return raw
    .filter((w) => w.end === null || w.end > afterMs)
    .map((w) => ({
      start: new Date(w.start),
      end: w.end === null ? null : new Date(w.end),
      peak: { t: new Date(w.peakMs), bac: w.peakBac }
    }));
}

/* Peak with quadratic refinement on non-uniform samples (returns sample as fallback). */
export function peakInfo(curve) {
  if (!curve || !curve.length) return null;
  let idx = 0;
  for (let i = 1; i < curve.length; i += 1) {
    if (curve[i].bac > curve[idx].bac) idx = i;
  }
  const mid = curve[idx];
  let best = { t: new Date(mid.t), bac: mid.bac };
  if (idx > 0 && idx < curve.length - 1 && mid.bac > curve[idx - 1].bac && mid.bac > curve[idx + 1].bac) {
    const a = curve[idx - 1];
    const c = curve[idx + 1];
    const t0 = toMs(a.t);
    const t1 = toMs(mid.t);
    const t2 = toMs(c.t);
    const dtA = t1 - t0;
    const dtC = t2 - t1;
    if (dtA > 0 && dtC > 0) {
      const r = dtA / dtC;
      const y0 = a.bac;
      const y1 = mid.bac;
      const y2 = c.bac;
      // Fit y(u) = aq·u² + bq·u + y1 with u = (t - t1) / dtC; samples at u=-r, 0, 1.
      const aq = (y0 - y1 + r * (y2 - y1)) / (r * r + r);
      const bq = (y2 - y1) - aq;
      if (aq < -1e-12) {
        const u = -bq / (2 * aq);
        if (u > -r && u < 1) {
          const yv = y1 - (bq * bq) / (4 * aq);
          if (yv >= y1 && yv <= MAX_BAC + 1e-9) {
            best = { t: new Date(t1 + u * dtC), bac: yv };
          }
        }
      }
    }
  }
  return best;
}

export function formatDurationMin(minutes) {
  const m = Math.max(0, Math.ceil(minutes));
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h > 0 ? `${h}h${String(mm).padStart(2, '0')}` : `${mm} min`;
}

export function selfTest() {
  const out = [];
  const add = (name, pass, info) => out.push({ name, pass: Boolean(pass), info: info == null ? '' : String(info) });
  const base = new Date('2026-01-15T20:00:00Z').getTime();
  const profile = { sex: 'male', weight: 70, height: 175, age: 30, metab: 'medium' };
  const beerGrams = grams(330, 4.7);
  const beer = { food: false, grams: beerGrams, t: new Date(base) };
  const beerAt = (h) => ({ food: false, grams: beerGrams, t: new Date(base + h * 3600000) });
  const mealAt = (h, factor) => ({ food: true, foodFactor: factor, t: new Date(base + h * 3600000) });

  add('ethanol grams', Math.abs(beerGrams - 12.23889) < 0.01, beerGrams.toFixed(3) + ' g');

  const vdMale = estimateVd(profile);
  const vdFemale = estimateVd({ ...profile, sex: 'female' });
  const vdOld = estimateVd({ ...profile, age: 70 });
  const vdTall = estimateVd({ ...profile, height: 195 });
  add('Watson Vd male ≈ 52.4 L', Math.abs(vdMale - 52.4) < 0.5, vdMale.toFixed(2) + ' L');
  add('female Vd lower', vdFemale < vdMale, vdFemale.toFixed(1) + ' L');
  add('older age lowers Vd', vdOld < vdMale, vdOld.toFixed(1) + ' L');
  add('taller height raises Vd', vdTall > vdMale, vdTall.toFixed(1) + ' L');
  add('invalid profile falls back safely', estimateVd({ weight: 'nope', height: null, age: -2 }) === vdMale, 'reference profile');

  const empty = simulate([beer], profile);
  const curve = empty.curve;
  const pk = peakInfo(curve);
  add('single beer peak 0.15–0.25 g/L', pk.bac > 0.15 && pk.bac < 0.25, pk.bac.toFixed(3) + ' g/L');
  add('single beer Tmax 15–40 min', (pk.t - base) / 60000 >= 15 && (pk.t - base) / 60000 <= 40, Math.round((pk.t - base) / 60000) + ' min');
  add('single beer dilution bound', pk.bac <= beerGrams / vdMale + 1e-6, (beerGrams / vdMale).toFixed(3) + ' g/L max');
  add('peak equals Vd estimate', Math.abs(empty.vd - vdMale) < 1e-9 && empty.beta === 0.15, 'vd/beta');
  const zero = finalBelowAfter(curve, 0.001, new Date(base));
  add('single beer sober before 4 h', Boolean(zero && zero.getTime() - base < 4 * 3600000), zero ? Math.round((zero - base) / 60000) + ' min' : 'never');
  const doseCurve = buildCurve([{ food: false, grams: 40, t: new Date(base) }], profile);
  const slope = (bacAt(doseCurve, base + 2 * 3600000) - bacAt(doseCurve, base + 2.5 * 3600000)) / 0.5;
  add('zero-order slope ≈ beta', Math.abs(slope - 0.15) < 0.02, slope.toFixed(3) + ' g/L/h');
  add('empty stomach before/after is zero', bacAt(curve, base - 1000) === 0 && bacAt(curve, base + 72 * 3600000) === 0, '0');
  let neg = false;
  for (const c of curve) if (c.bac < 0) neg = true;
  add('no negative BAC', !neg, neg ? 'negative found' : 'ok');

  const fedSim = simulate([beer, mealAt(0, 0.6)], profile);
  const pkFed = peakInfo(fedSim.curve);
  const zeroFed = finalBelowAfter(fedSim.curve, 0.001, new Date(base));
  add('meal lowers peak', pkFed.bac < pk.bac, pkFed.bac.toFixed(3) + ' < ' + pk.bac.toFixed(3));
  add('meal delays peak', pkFed.t >= pk.t, Math.round((pkFed.t - pk.t) / 60000) + ' min later');
  add('meal does not shorten sobriety', Boolean(zeroFed && zeroFed >= zero - 5 * 60000), zeroFed ? Math.round((zeroFed - base) / 60000) + ' min' : 'never');
  const late = simulate([beer, mealAt(4, 0.6)], profile).curve;
  add('late meal after absorption has no effect', Math.abs(bacAt(late, new Date(base + 2 * 3600000)) - bacAt(curve, new Date(base + 2 * 3600000))) < 1e-6, 'same BAC at +2 h');
  const earlyMeal = simulate([mealAt(-1, 0.6), beer], profile).curve;
  add('meal before first drink changes curve', Math.abs(peakInfo(earlyMeal).bac - pk.bac) > 1e-4, peakInfo(earlyMeal).bac.toFixed(3) + ' g/L');

  const four = simulate([beerAt(0), beerAt(1), beerAt(2), beerAt(3)], profile);
  const pkFour = peakInfo(four.curve);
  add('four beers peak 0.40–0.70', pkFour.bac > 0.40 && pkFour.bac < 0.70, pkFour.bac.toFixed(3) + ' g/L');
  add('total grams conserved in meta', Math.abs(four.totalGrams - 4 * beerGrams) < 1e-6, four.totalGrams.toFixed(2) + ' g');

  const triple = [beerAt(0), beerAt(0), beerAt(0), beerAt(3), beerAt(3), beerAt(3)];
  const rounds = simulate(triple, profile);
  const firstDown = crossing(rounds.curve, 0.5);
  const laterDown = firstBelowAfter(rounds.curve, 0.5, new Date(base + 3.2 * 3600000));
  const finalDown = finalBelowAfter(rounds.curve, 0.5, new Date(base + 3.2 * 3600000));
  const wins = aboveWindows(rounds.curve, 0.5, new Date(base));
  add('next crossing skips earlier declines', Boolean(laterDown && firstDown && laterDown > firstDown), laterDown ? Math.round((laterDown - base) / 60000) + ' min' : 'never');
  add('final crossing is the last decline', Boolean(finalDown && laterDown && finalDown >= laterDown), finalDown ? Math.round((finalDown - base) / 60000) + ' min' : 'never');
  add('two rounds give two above-limit windows', wins.length === 2 && wins[0].end && wins[1].start && wins[1].start >= wins[0].end, wins.length + ' windows');

  const zeroLimit = aboveWindows(curve, 0, new Date(base));
  add('zero limit treats any alcohol as above', zeroLimit.length === 1 && zeroLimit[0].peak.bac > 0.15, zeroLimit.length ? 'from ' + Math.round((zeroLimit[0].start - base) / 60000) + ' min' : 'none');
  const zeroCurve = finalBelowAfter(curve, 0, new Date(base));
  add('zero limit clears when BAC reaches 0', Boolean(zeroCurve && zeroCurve > pk.t), zeroCurve ? Math.round((zeroCurve - base) / 60000) + ' min' : 'never');

  const huge = simulate([{ food: false, grams: 2000, t: new Date(base) }], profile);
  add('extreme dose capped at 4 g/L', huge.capped && Math.max(...huge.curve.map((c) => c.bac)) <= MAX_BAC, 'cap ' + MAX_BAC);
  add('no drinks gives empty curve', buildCurve([mealAt(0, 0.6)], profile).length === 0, '0 points');
  const bad = simulate([{ food: false, grams: -4, t: 'nope' }, { food: true, foodFactor: 0.6, t: 'bad' }, null], profile);
  add('invalid items ignored', bad.curve.length === 0 && bad.totalGrams === 0, 'empty');
  const soon = simulate([{ food: false, grams: 10, t: new Date(base) }], profile, { stepMs: 30000 });
  add('simulation step option respected', soon.curve.length > 0 && (toMs(soon.curve[1].t) - base) <= 30000 + 1e-6, 'step ok');
  return out;
}

export const model = Object.freeze({
  APP_ID, ETH, BLOOD_WATER, MIN_TBW, BETA, LEGAL_LIMIT, LIMIT_PROFILES, UA, KA_EMPTY, KA_FED,
  MAX_HOURS, MAX_BAC, BAC_ZERO, STEP_MS, MAX_POINTS, MAX_ITEMS, DEFAULT_PROFILE, PROFILE_BOUNDS,
  toMs, normalizeLimit, profileErrors, normalizeProfile, grams, watsonTBW, estimateVd,
  mealStrength, mealTauMin, fullnessAt, absorptionPerHour, simulate, buildCurve, findPoint, bacAt,
  crossing, firstBelowAfter, finalBelowAfter, nextCrossing, lastCrossing, aboveWindows, peakInfo,
  formatDurationMin, selfTest
});
