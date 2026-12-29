/** Seven times of day. az: 0 behind the targets, 90 from the right; el: height of the sun. Colours are linear light. */
export const LIGHTS = {
  mattina: { az: 62, el: 24, sun: [3.3, 2.55, 1.75], top: [.17, .36, .66], low: [.86, .74, .56], glow: [1.0, .66, .32], amb: [.40, .50, .66], bounce: [.34, .23, .14], fog: .00062, haze: .35, exp: 1.0, dust: .35 },
  giorno: { az: -58, el: 38, sun: [3.9, 3.35, 2.55], top: [.12, .30, .62], low: [.82, .76, .64], glow: [.9, .70, .42], amb: [.42, .52, .68], bounce: [.42, .30, .19], fog: .00058, haze: 1, exp: .92, dust: .5 },
  oro: { az: 74, el: 13, sun: [4.0, 2.35, 1.10], top: [.14, .27, .52], low: [1.0, .66, .38], glow: [1.5, .72, .24], amb: [.36, .40, .52], bounce: [.36, .20, .10], fog: .00080, haze: .5, exp: 1.02, dust: .7 },
  tempesta: { az: -40, el: 40, sun: [1.35, .95, .58], top: [.44, .29, .16], low: [.62, .40, .21], glow: [.5, .3, .12], amb: [.44, .33, .22], bounce: [.26, .17, .10], fog: .0016, haze: 0, exp: 1.05, dust: 2.2, storm: [.60, .385, .20] },
  notte: { az: -66, el: 34, sun: [.20, .29, .48], top: [.006, .012, .032], low: [.030, .046, .080], glow: [.05, .07, .11], amb: [.040, .058, .105], bounce: [.018, .022, .032], fog: .00062, haze: 0, exp: 1.65, dust: .2, stars: 1, moon: 1 },
  tramonto: { az: -28, el: 7, sun: [3.9, 1.65, .62], top: [.13, .15, .36], low: [1.15, .48, .26], glow: [2.0, .66, .20], amb: [.34, .30, .44], bounce: [.26, .13, .09], fog: .00092, haze: .25, exp: 1.0, dust: .6 },
  alba: { az: 40, el: 9, sun: [3.3, 1.95, 1.15], top: [.20, .30, .54], low: [.98, .62, .52], glow: [1.5, .70, .38], amb: [.38, .40, .54], bounce: [.28, .17, .13], fog: .00085, haze: .2, exp: 1.02, dust: .5 },
};
export const sunDir = (L) => { const a = L.az * Math.PI / 180, e = L.el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
