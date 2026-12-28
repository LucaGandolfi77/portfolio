/* Audio Neural Analysis — pure spectral feature extraction (12 features) */

export const BANDS = [[0, 0.04], [0.04, 0.15], [0.15, 0.45], [0.45, 0.8], [0.8, 1.0]];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Extract 12 normalized spectral features from a dB spectrum, previous frame
 * and time-domain samples.
 * @param {Float32Array} db  frequency bins in dB (-100..0)
 * @param {Float32Array|null} prevDb previous frame for spectral flux
 * @param {Float32Array|null} td time-domain samples for zero-crossing rate
 * @returns {Float32Array} 12 features in 0..1
 */
export function extractFeatures(db, prevDb, td) {
  const nb = db.length;
  const p = new Float32Array(nb);
  for (let i = 0; i < nb; i += 1) p[i] = Math.pow(10, db[i] / 20);

  const en = BANDS.map(([a, b]) => {
    let s = 0;
    const i0 = Math.floor(a * nb);
    const i1 = Math.min(nb - 1, Math.floor(b * nb));
    for (let i = i0; i <= i1; i += 1) s += p[i] * p[i];
    return s;
  });
  const tot = en.reduce((a, b) => a + b, 0) || 1;
  const props = en.map((e) => e / tot);

  let cNum = 0;
  let cDen = 0;
  for (let i = 0; i < nb; i += 1) {
    cNum += i * p[i];
    cDen += p[i];
  }
  const centroid = cDen ? (cNum / cDen) / (nb - 1) : 0;
  const eTot = cDen || 1;

  let acc = 0;
  let roll = 0;
  for (let i = 0; i < nb; i += 1) {
    acc += p[i];
    if (acc >= 0.85 * eTot) {
      roll = i / (nb - 1);
      break;
    }
  }

  let flux = 0;
  if (prevDb) {
    let diff = 0;
    let prevSum = 0;
    for (let i = 0; i < nb; i += 1) {
      const prevP = Math.pow(10, prevDb[i] / 20);
      diff += Math.abs(p[i] - prevP);
      prevSum += prevP;
    }
    flux = prevSum > 1e-9 ? clamp(diff / prevSum, 0, 1) : 0;
  }

  let zcr = 0;
  if (td) {
    for (let i = 1; i < td.length; i += 1) {
      if ((td[i - 1] < 0) !== (td[i] < 0)) zcr += 1;
    }
    zcr /= Math.max(1, td.length - 1);
  }

  let varNum = 0;
  for (let i = 0; i < nb; i += 1) {
    varNum += ((i / (nb - 1)) - centroid) ** 2 * p[i];
  }
  const spread = clamp(varNum / (eTot || 1), 0, 1);

  let lg = 0;
  let la = 0;
  for (let i = 0; i < nb; i += 1) {
    // Keep a floor in the geometric mean so empty bins do not vanish from the average.
    lg += Math.log(Math.max(p[i], 1e-6));
    la += p[i];
  }
  const flatness = clamp(Math.exp(lg / nb) / (la / nb + 1e-9), 0, 1);

  const hilo = clamp(props[4] / Math.max(1e-3, props[0]), 0, 1);

  return new Float32Array([
    props[0], props[1], props[2], props[3], props[4],
    centroid, roll, flux, zcr, spread, hilo, flatness
  ]);
}
