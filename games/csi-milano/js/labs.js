/* Lab analyses: pure rules for every activity type (check an answer, solve it, validate params).
   The UI for each lives in lab-ui.js. Simplifications are noted next to each type and in the game's
   "Note di laboratorio" panel. */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const uniqueMatch = (list, pred, match) => {
  const hits = list.filter(pred).map((x) => x.id);
  return hits.length === 1 && hits[0] === match;
};

/** Oil immersion: the mounting oil's refractive index falls as it warms (simplified linear model). */
export const oilIndex = (tempC) => 1.5300 - 0.0004 * (tempC - 20);
export const tempForIndex = (ri) => 20 + (1.5300 - ri) / 0.0004;

export const LAB_TYPES = {
  /* Latent print: dust, lift, then compare pattern type and three marked minutiae.
     Real identification compares many more points; here three stand for the whole comparison. */
  prints: {
    check: (p, a) => a === p.match,
    solve: (p) => p.match,
    validate: (p) => uniqueMatch(p.cards, (k) => k.pattern === p.latent.pattern && same(k.minutiae, p.latent.minutiae), p.match)
  },
  /* Shoe impression: tread pattern and size. A cast also shows wear marks, which we skip. */
  sole: {
    check: (p, a) => a === p.match,
    solve: (p) => p.match,
    validate: (p) => uniqueMatch(p.shoes, (s) => s.tread === p.print.tread && s.size === p.print.size, p.match)
  },
  /* Fibre under the comparison microscope: bring it into focus, then compare colour and cross-section. */
  fibre: {
    check: (p, a) => !!a && Math.abs(a.focus - p.focus) <= 0.08 && a.ref === p.match,
    solve: (p) => ({ focus: p.focus, ref: p.match }),
    validate: (p) => p.focus > 0.1 && p.focus < 0.9 && uniqueMatch(p.refs, (r) => r.color === p.sample.color && r.section === p.sample.section, p.match)
  },
  /* Thin-layer chromatography of an ink: the pattern of bands (Rf values) is compared with reference pens. */
  ink: {
    check: (p, a) => a === p.match,
    solve: (p) => p.match,
    validate: (p) => uniqueMatch(p.refs, (r) => same(r.bands, p.bands), p.match)
  },
  /* Glass refractive index by hot-stage oil immersion: warm the oil until the fragment's edge vanishes. */
  glass: {
    check: (p, a) => !!a && Math.abs(oilIndex(a.temp) - p.fragment) <= 0.0008 && a.ref === p.match,
    solve: (p) => ({ temp: tempForIndex(p.fragment), ref: p.match }),
    validate: (p) => {
      const t = tempForIndex(p.fragment);
      return t > 22 && t < 78 && uniqueMatch(p.refs, (r) => Math.abs(r.ri - p.fragment) <= 0.0004, p.match);
    }
  },
  /* Camera clock: work out the offset from an event whose real time is known, then correct another frame. */
  clock: {
    check: (p, a) => a === p.eventCam - (p.knownCam - p.knownReal),
    solve: (p) => p.eventCam - (p.knownCam - p.knownReal),
    validate: (p) => [p.knownReal, p.knownCam, p.eventCam].every(Number.isFinite)
  },
  /* Spot tests: a few drops of reagent change colour; the pattern points to one substance class.
     A spot test is only presumptive: a real lab confirms it with chromatography and mass spectrometry. */
  tox: {
    check: (p, a) => a === p.match,
    solve: (p) => p.match,
    validate: (p) => uniqueMatch(p.table, (row) => p.reagents.every((r) => row.colors[r.id] === p.results[r.id]), p.match)
  }
};

export const solveLab = (lab) => LAB_TYPES[lab.type].solve(lab.params);
export const checkLab = (lab) => (params, answer) => LAB_TYPES[lab.type].check(params, answer);
