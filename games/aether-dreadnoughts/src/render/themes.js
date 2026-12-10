/* Looks for the theaters: sky gradient, cloud-sea palette, fog and lights. Colours are linear-ish RGB triples (0..1). */

const sunset = {
  sky: { c0: [1.0, 0.62, 0.24], c1: [0.86, 0.38, 0.30], c2: [0.10, 0.17, 0.30], c3: [0.36, 0.27, 0.18], c4: [0.16, 0.15, 0.15], sunCol: [1.0, 0.75, 0.4], sun: [-0.55, 0.16, 0.8], stars: 0, moon: 0, planet: 0, aurora: 0, cloud: [0.18, 0.10, 0.06] },
  sea: { shade0: [0.20, 0.14, 0.18], shade1: [0.35, 0.25, 0.26], top0: [1.0, 0.72, 0.42], top1: [0.95, 0.52, 0.36], fog: [1.0, 0.66, 0.34], mist0: [1.0, 0.82, 0.6], mist1: [0.7, 0.62, 0.55], dark: [0.62, 0.58, 0.56] },
  fog: [0xe9a560, 0.000085], light: { sun: 0xffc88a, sunI: 3.2, hemiSky: 0xb7c6e8, hemiGnd: 0xd88a50, hemiI: 1.2, expo: 1.05, env: 1.1 }
};

export const LOOKS = {
  sunset,
  thunderhead: {
    sky: { c0: [0.40, 0.38, 0.34], c1: [0.26, 0.22, 0.27], c2: [0.04, 0.05, 0.09], c3: [0.16, 0.15, 0.14], c4: [0.07, 0.07, 0.10], sunCol: [0.22, 0.27, 0.42], sun: [-0.4, 0.2, 0.85], stars: 0, moon: 0, planet: 0, aurora: 0, cloud: [0.04, 0.04, 0.06] },
    sea: { shade0: [0.07, 0.07, 0.10], shade1: [0.18, 0.18, 0.23], top0: [0.62, 0.62, 0.70], top1: [0.40, 0.40, 0.50], fog: [0.30, 0.31, 0.38], mist0: [0.5, 0.5, 0.58], mist1: [0.35, 0.35, 0.42], dark: [0.70, 0.70, 0.74] },
    fog: [0x4a4c5a, 0.00014], light: { sun: 0xaab8e0, sunI: 1.5, hemiSky: 0x6a7490, hemiGnd: 0x2a2a30, hemiI: 0.95, expo: 1.1, env: 0.8 }
  },
  maelstrom: {
    sky: { c0: [1.0, 0.52, 0.34], c1: [0.74, 0.24, 0.52], c2: [0.09, 0.05, 0.25], c3: [0.30, 0.17, 0.30], c4: [0.14, 0.09, 0.18], sunCol: [1.0, 0.6, 0.5], sun: [0.3, 0.18, 0.93], stars: 0.35, moon: 0, planet: 0, aurora: 0, cloud: [0.12, 0.04, 0.09] },
    sea: { shade0: [0.16, 0.09, 0.20], shade1: [0.38, 0.21, 0.42], top0: [1.0, 0.62, 0.60], top1: [0.78, 0.38, 0.62], fog: [0.88, 0.42, 0.52], mist0: [1.0, 0.7, 0.7], mist1: [0.7, 0.5, 0.62], dark: [0.66, 0.56, 0.66] },
    fog: [0xc96a86, 0.000095], light: { sun: 0xffb090, sunI: 3.0, hemiSky: 0xb09ae0, hemiGnd: 0xc86a8a, hemiI: 1.15, expo: 1.05, env: 1.05 }
  },
  midnight: {
    sky: { c0: [0.12, 0.17, 0.34], c1: [0.07, 0.09, 0.22], c2: [0.008, 0.015, 0.06], c3: [0.05, 0.06, 0.1], c4: [0.03, 0.04, 0.06], sunCol: [0.10, 0.14, 0.26], sun: [-0.45, 0.34, 0.82], stars: 1, moon: 1, planet: 0, aurora: 0.35, cloud: [0.02, 0.03, 0.07] },
    sea: { shade0: [0.03, 0.04, 0.09], shade1: [0.09, 0.12, 0.21], top0: [0.34, 0.42, 0.62], top1: [0.20, 0.27, 0.48], fog: [0.10, 0.14, 0.28], mist0: [0.42, 0.5, 0.7], mist1: [0.25, 0.3, 0.45], dark: [0.7, 0.72, 0.8] },
    fog: [0x141c36, 0.00012], light: { sun: 0x8fa8ff, sunI: 1.9, hemiSky: 0x3a4a80, hemiGnd: 0x1a2038, hemiI: 1.1, expo: 1.35, env: 0.9 }
  },
  ring: {
    sky: { c0: [0.62, 0.30, 0.50], c1: [0.22, 0.14, 0.42], c2: [0.0, 0.0, 0.025], c3: [0.12, 0.1, 0.2], c4: [0.05, 0.05, 0.08], sunCol: [0.55, 0.45, 0.4], sun: [-0.6, 0.55, 0.58], stars: 1, moon: 0, planet: 1, aurora: 0.9, cloud: [0.08, 0.06, 0.12] },
    sea: { shade0: [0.26, 0.26, 0.42], shade1: [0.52, 0.52, 0.70], top0: [0.98, 0.86, 0.96], top1: [0.74, 0.70, 0.92], fog: [0.50, 0.42, 0.68], mist0: [0.9, 0.8, 0.95], mist1: [0.6, 0.55, 0.75], dark: [0.8, 0.78, 0.86] },
    fog: [0x6a5a96, 0.00006], light: { sun: 0xfff2e0, sunI: 4.2, hemiSky: 0x6070ff, hemiGnd: 0x40306a, hemiI: 0.8, expo: 1.1, env: 1.0 }
  },
  /* ---- Naval Command seas: the `ocean` palette is the water body; reflections and horizon use the sky look ---- */
  bluewater: {
    sky: { c0: [0.80, 0.89, 0.96], c1: [0.58, 0.76, 0.94], c2: [0.10, 0.30, 0.66], c3: [0.62, 0.70, 0.78], c4: [0.46, 0.52, 0.6], sunCol: [1.0, 0.95, 0.82], sun: [-0.45, 0.42, 0.78], stars: 0, moon: 0, planet: 0, aurora: 0, cloud: [0.5, 0.52, 0.55] },
    sea: { shade0: [0.2, 0.3, 0.4], shade1: [0.4, 0.5, 0.6], top0: [0.9, 0.95, 1.0], top1: [0.7, 0.8, 0.9], fog: [0.8, 0.89, 0.96], mist0: [0.9, 0.95, 1], mist1: [0.7, 0.8, 0.9], dark: [0.7, 0.75, 0.8] },
    ocean: { deep: [0.02, 0.15, 0.30], shallow: [0.06, 0.38, 0.46], foam: 0.8 },
    fog: [0xcfe3f5, 0.00004], light: { sun: 0xfff1d6, sunI: 3.4, hemiSky: 0xbfd6f2, hemiGnd: 0x4f7a96, hemiI: 1.25, expo: 1.0, env: 1.1 }
  },
  squall: {
    sky: { c0: [0.40, 0.43, 0.47], c1: [0.26, 0.29, 0.34], c2: [0.06, 0.08, 0.13], c3: [0.22, 0.24, 0.28], c4: [0.1, 0.11, 0.14], sunCol: [0.28, 0.32, 0.4], sun: [-0.4, 0.28, 0.86], stars: 0, moon: 0, planet: 0, aurora: 0, cloud: [0.06, 0.07, 0.09] },
    sea: { shade0: [0.07, 0.07, 0.1], shade1: [0.18, 0.18, 0.23], top0: [0.62, 0.62, 0.7], top1: [0.4, 0.4, 0.5], fog: [0.3, 0.31, 0.38], mist0: [0.5, 0.5, 0.58], mist1: [0.35, 0.35, 0.42], dark: [0.7, 0.7, 0.74] },
    ocean: { deep: [0.025, 0.06, 0.09], shallow: [0.07, 0.15, 0.18], foam: 1.35 },
    fog: [0x5d646e, 0.00017], light: { sun: 0xaab8e0, sunI: 1.4, hemiSky: 0x7c8898, hemiGnd: 0x2b3238, hemiI: 1.0, expo: 1.1, env: 0.75 }
  },
  fogbank: {
    sky: { c0: [0.72, 0.76, 0.78], c1: [0.68, 0.72, 0.75], c2: [0.56, 0.61, 0.66], c3: [0.64, 0.68, 0.72], c4: [0.6, 0.64, 0.68], sunCol: [0.9, 0.9, 0.84], sun: [-0.35, 0.3, 0.88], stars: 0, moon: 0, planet: 0, aurora: 0, cloud: [0.3, 0.32, 0.34] },
    sea: { shade0: [0.3, 0.32, 0.35], shade1: [0.5, 0.52, 0.55], top0: [0.8, 0.82, 0.85], top1: [0.65, 0.68, 0.72], fog: [0.72, 0.76, 0.78], mist0: [0.8, 0.82, 0.85], mist1: [0.65, 0.68, 0.72], dark: [0.8, 0.8, 0.82] },
    ocean: { deep: [0.16, 0.2, 0.22], shallow: [0.28, 0.33, 0.35], foam: 0.35 },
    fog: [0xb4bdc4, 0.00042], light: { sun: 0xe8e8e0, sunI: 1.6, hemiSky: 0xc4ccd2, hemiGnd: 0x70787e, hemiI: 1.45, expo: 1.05, env: 0.9 }
  },
  moonstrait: {
    sky: { c0: [0.12, 0.17, 0.30], c1: [0.07, 0.10, 0.22], c2: [0.01, 0.02, 0.07], c3: [0.05, 0.06, 0.1], c4: [0.03, 0.04, 0.06], sunCol: [0.55, 0.65, 0.85], sun: [-0.5, 0.36, 0.78], stars: 1, moon: 1, planet: 0, aurora: 0, cloud: [0.03, 0.04, 0.07] },
    sea: { shade0: [0.03, 0.04, 0.09], shade1: [0.09, 0.12, 0.21], top0: [0.34, 0.42, 0.62], top1: [0.2, 0.27, 0.48], fog: [0.1, 0.14, 0.28], mist0: [0.42, 0.5, 0.7], mist1: [0.25, 0.3, 0.45], dark: [0.7, 0.72, 0.8] },
    ocean: { deep: [0.005, 0.02, 0.05], shallow: [0.02, 0.07, 0.12], foam: 0.55 },
    fog: [0x141c36, 0.0001], light: { sun: 0x8fa8ff, sunI: 2.0, hemiSky: 0x3a4a80, hemiGnd: 0x161c30, hemiI: 1.1, expo: 1.35, env: 0.9 }
  }
};
