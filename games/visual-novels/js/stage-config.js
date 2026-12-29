/* Per-scene lighting, camera, particles and Blender set mapping. */

const baseCam = { pos: [0, 1.85, 5.9], look: [0, 1.12, 0], fov: 38 };

function cfg(model, opts) {
  return {
    model,
    bg: opts.bg || '#0b0b18',
    fog: opts.fog || null,
    camera: { ...baseCam, ...(opts.camera || {}) },
    lights: opts.lights || [],
    fx: opts.fx || {},
    fxColor: opts.fxColor || null,
    emitter: opts.emitter || [0, 0.9, 0.6],
    spin: opts.spin || [],
    oscillate: opts.oscillate || [],
    floatPrefix: opts.floatPrefix || null,
    pulse: opts.pulse || null,
    flicker: opts.flicker || null,
    accent: opts.accent || '#d9b46a'
  };
}

export const SCENE_CONFIG = {
  // ---------------- Fidenza's Roundabout ----------------
  'round-sunset': cfg('fidenza-round', {
    bg: '#160f24',
    fog: { color: '#2b1e3a', near: 8, far: 22 },
    accent: '#ffb86b',
    lights: [
      { type: 'hemi', sky: '#ffb98a', ground: '#231a2e', intensity: 0.95 },
      { type: 'dir', color: '#ffd3a8', intensity: 2.2, pos: [-3.5, 5.5, 4.0] },
      { type: 'point', color: '#ffb066', intensity: 15, pos: [0, 2.4, 0.2], distance: 9 },
      { type: 'point', color: '#7b95ff', intensity: 9, pos: [2.8, 2.2, 2.8], distance: 8 }
    ],
    fx: { dust: 0.35 },
    fxColor: '#ffd9a8',
    spin: [{ name: 'Cars', axis: 'y', speed: 0.10 }]
  }),
  'round-night': cfg('fidenza-round', {
    bg: '#070b1c',
    fog: { color: '#0e1730', near: 9, far: 24 },
    accent: '#7aa2ff',
    lights: [
      { type: 'hemi', sky: '#5b7bd8', ground: '#181226', intensity: 0.8 },
      { type: 'dir', color: '#9fb6ff', intensity: 1.5, pos: [3.0, 5.5, 3.5] },
      { type: 'point', color: '#ffbf72', intensity: 16, pos: [0, 2.5, 0.3], distance: 9 },
      { type: 'point', color: '#6f8cff', intensity: 10, pos: [-2.9, 2.2, 2.8], distance: 8 }
    ],
    fx: { rain: 0.85, dust: 0.15 },
    fxColor: '#b9d4ff',
    spin: [{ name: 'Cars', axis: 'y', speed: 0.14 }]
  }),
  'round-dawn': cfg('fidenza-round', {
    bg: '#1d1c35',
    fog: { color: '#4b3d5a', near: 8, far: 23 },
    accent: '#ffc98a',
    lights: [
      { type: 'hemi', sky: '#ffcab0', ground: '#2a2238', intensity: 1.0 },
      { type: 'dir', color: '#ffd6b0', intensity: 2.1, pos: [-4.0, 4.8, 3.5] },
      { type: 'point', color: '#ffb878', intensity: 12, pos: [0, 2.2, 0.3], distance: 9 },
      { type: 'point', color: '#8ab0ff', intensity: 8, pos: [2.6, 2.0, 2.4], distance: 7 }
    ],
    fx: { dust: 0.4 },
    fxColor: '#ffe1ba',
    spin: [{ name: 'Cars', axis: 'y', speed: 0.07 }]
  }),
  'car-night': cfg('fidenza-car', {
    bg: '#050711',
    fog: { color: '#0a1020', near: 6, far: 18 },
    accent: '#7aa2ff',
    camera: { pos: [0, 1.7, 5.2], look: [0, 1.05, -0.35], fov: 40 },
    lights: [
      { type: 'hemi', sky: '#5672c7', ground: '#16101e', intensity: 0.72 },
      { type: 'dir', color: '#ffcc9a', intensity: 1.35, pos: [-2.5, 4.5, 3.5] },
      { type: 'point', color: '#ffb66e', intensity: 10, pos: [-0.8, 1.4, 0.5], distance: 6 },
      { type: 'point', color: '#6c9dff', intensity: 12, pos: [1.1, 1.35, -0.9], distance: 6 }
    ],
    fx: { rain: 0.45 },
    fxColor: '#a9c7ff',
    oscillate: [
      { name: 'WiperL', axis: 'x', amp: 0.42, speed: 3.1, phase: 0 },
      { name: 'WiperR', axis: 'x', amp: 0.42, speed: 3.1, phase: 0.45 }
    ]
  }),
  hospital: cfg('fidenza-hospital', {
    bg: '#0c1a20',
    fog: { color: '#142a31', near: 9, far: 24 },
    accent: '#7be3d0',
    lights: [
      { type: 'hemi', sky: '#b8e7e2', ground: '#1a252c', intensity: 1.0 },
      { type: 'dir', color: '#d9f6f0', intensity: 1.7, pos: [2.5, 5.5, 4.0] },
      { type: 'point', color: '#72d9c5', intensity: 11, pos: [0.2, 2.2, 0.4], distance: 8 },
      { type: 'point', color: '#ffd09a', intensity: 7, pos: [-2.4, 1.5, 1.0], distance: 6 }
    ],
    fx: { dust: 0.2 },
    fxColor: '#d7f8f1'
  }),
  home: cfg('fidenza-home', {
    bg: '#170f0d',
    fog: { color: '#2a1c18', near: 8, far: 22 },
    accent: '#f3c37a',
    lights: [
      { type: 'hemi', sky: '#ffcf9c', ground: '#241712', intensity: 0.9 },
      { type: 'dir', color: '#ffd2a2', intensity: 1.8, pos: [-3.0, 5.0, 4.0] },
      { type: 'point', color: '#ffb873', intensity: 16, pos: [2.2, 1.9, 0.9], distance: 8 },
      { type: 'point', color: '#ffcf9a', intensity: 8, pos: [-2.4, 1.5, 0.8], distance: 6 }
    ],
    fx: { dust: 0.25 },
    fxColor: '#ffe3b9'
  }),
  wheat: cfg('fidenza-wheat', {
    bg: '#2c1c12',
    fog: { color: '#6e4a26', near: 9, far: 26 },
    accent: '#ffcf7a',
    lights: [
      { type: 'hemi', sky: '#ffd59a', ground: '#55381d', intensity: 1.05 },
      { type: 'dir', color: '#ffd38e', intensity: 2.6, pos: [3.5, 5.5, 3.0] },
      { type: 'point', color: '#ffb45c', intensity: 13, pos: [0, 2.2, 0.6], distance: 10 }
    ],
    fx: { dust: 0.55 },
    fxColor: '#ffe2ad',
    spin: []
  }),
  island: cfg('fidenza-island', {
    bg: '#081720',
    fog: { color: '#0e2e38', near: 9, far: 24 },
    accent: '#7ad0c0',
    lights: [
      { type: 'hemi', sky: '#7ac7c4', ground: '#0e1b23', intensity: 0.9 },
      { type: 'dir', color: '#a9dbe2', intensity: 1.8, pos: [2.5, 5.2, 3.5] },
      { type: 'point', color: '#ffcf8f', intensity: 14, pos: [-1.2, 2.2, 0.6], distance: 7 },
      { type: 'point', color: '#5fa9c9', intensity: 8, pos: [0, 1.6, 2.6], distance: 9 }
    ],
    fx: { dust: 0.45 },
    fxColor: '#bfe6df'
  }),

  // ---------------- Ai Tale ----------------
  lab: cfg('aitale-lab', {
    bg: '#08131c',
    fog: { color: '#0d202b', near: 9, far: 24 },
    accent: '#62e6f2',
    lights: [
      { type: 'hemi', sky: '#8fd8e8', ground: '#0f1b24', intensity: 0.85 },
      { type: 'dir', color: '#bfeaf5', intensity: 1.6, pos: [-2.5, 5.5, 4.0] },
      { type: 'point', color: '#58dcf0', intensity: 14, pos: [0.4, 2.2, -0.4], distance: 8 },
      { type: 'point', color: '#ffcf8f', intensity: 8, pos: [2.4, 1.8, 1.2], distance: 6 }
    ],
    fx: { dust: 0.22 },
    fxColor: '#c8f6ff'
  }),
  core: cfg('aitale-core', {
    bg: '#040810',
    fog: { color: '#08131f', near: 7, far: 21 },
    accent: '#62e6f2',
    lights: [
      { type: 'hemi', sky: '#3f7ea0', ground: '#05080d', intensity: 0.65 },
      { type: 'dir', color: '#79c7ff', intensity: 1.2, pos: [2.5, 5.5, 3.5] },
      { type: 'point', color: '#62e6f2', intensity: 24, pos: [0, 1.8, -0.3], distance: 8 },
      { type: 'point', color: '#a58cff', intensity: 12, pos: [1.6, 2.4, 1.8], distance: 7 }
    ],
    fx: { dust: 0.5 },
    fxColor: '#9df5ff',
    spin: [
      { name: 'CoreRingA', axis: 'y', speed: 0.55, tilt: 0.3 },
      { name: 'CoreRingB', axis: 'y', speed: -0.4, tilt: -0.2 }
    ],
    pulse: { name: 'Core', amount: 0.05, speed: 2.2 }
  }),
  roof: cfg('aitale-roof', {
    bg: '#1a233b',
    fog: { color: '#2a3758', near: 9, far: 28 },
    accent: '#ffbf8a',
    camera: { pos: [0, 1.85, 5.9], look: [0, 1.2, 0], fov: 38 },
    lights: [
      { type: 'hemi', sky: '#ffcfb2', ground: '#252c42', intensity: 1.0 },
      { type: 'dir', color: '#ffd6b8', intensity: 2.2, pos: [3.5, 5.0, 3.6] },
      { type: 'point', color: '#ffb77d', intensity: 10, pos: [2.2, 2.2, -0.6], distance: 9 },
      { type: 'point', color: '#8ec4ff', intensity: 8, pos: [-2.6, 2.2, 2.2], distance: 8 }
    ],
    fx: { dust: 0.45 },
    fxColor: '#ffe7cf'
  }),

  // ---------------- Proust ----------------
  bedroom: cfg('proust-bedroom', {
    bg: '#100d1d',
    fog: { color: '#1a1530', near: 8, far: 22 },
    accent: '#d9b46a',
    lights: [
      { type: 'hemi', sky: '#8d86c9', ground: '#1a1226', intensity: 0.75 },
      { type: 'dir', color: '#ffd79a', intensity: 1.5, pos: [-2.5, 5.2, 3.8] },
      { type: 'point', color: '#ffc476', intensity: 15, pos: [-0.9, 1.6, 0.7], distance: 7 },
      { type: 'point', color: '#7fa7ff', intensity: 8, pos: [2.5, 2.2, 1.2], distance: 8 }
    ],
    fx: { dust: 0.5 },
    fxColor: '#ffe2ad',
    spin: [{ name: 'LanternDrum', axis: 'x', speed: 0.7 }]
  }),
  combray: cfg('proust-combray', {
    bg: '#16241a',
    fog: { color: '#2a3a28', near: 10, far: 28 },
    accent: '#f0d08a',
    lights: [
      { type: 'hemi', sky: '#ffe3ac', ground: '#27301d', intensity: 1.0 },
      { type: 'dir', color: '#ffe0a8', intensity: 2.3, pos: [-3.5, 5.5, 3.8] },
      { type: 'point', color: '#ffcf8a', intensity: 12, pos: [-0.85, 1.6, 0.4], distance: 7 }
    ],
    fx: { steam: 0.55, dust: 0.35 },
    fxColor: '#fff1cf',
    emitter: [-0.85, 0.9, 0.35]
  }),
  salon: cfg('proust-salon', {
    bg: '#170d18',
    fog: { color: '#2a1626', near: 8, far: 23 },
    accent: '#d9b46a',
    lights: [
      { type: 'hemi', sky: '#d1a4c8', ground: '#1f1220', intensity: 0.85 },
      { type: 'dir', color: '#ffd2a4', intensity: 1.9, pos: [-3.0, 5.5, 3.8] },
      { type: 'point', color: '#ffc170', intensity: 20, pos: [0.2, 2.5, 0.15], distance: 9 },
      { type: 'point', color: '#ff8b55', intensity: 10, pos: [-1.1, 1.0, -1.2], distance: 5 }
    ],
    fx: { dust: 0.45, embers: 0.3 },
    fxColor: '#ffe0b0',
    flicker: { color: '#ff9250', intensity: 10, pos: [-1.1, 0.9, -1.4] }
  }),
  bois: cfg('proust-bois', {
    bg: '#0d1626',
    fog: { color: '#1a2a44', near: 7, far: 24 },
    accent: '#a9c6e8',
    lights: [
      { type: 'hemi', sky: '#7c96c9', ground: '#131b2a', intensity: 0.8 },
      { type: 'dir', color: '#bcd2f1', intensity: 1.6, pos: [2.5, 5.2, 3.6] },
      { type: 'point', color: '#ffca8c', intensity: 15, pos: [1.6, 1.9, 0.2], distance: 7 },
      { type: 'point', color: '#7ea8ff', intensity: 8, pos: [-2.6, 2.2, 2.4], distance: 8 }
    ],
    fx: { dust: 0.55, steam: 0.25 },
    fxColor: '#d7e4ff',
    emitter: [0, 0.7, 0.2]
  }),

  // ---------------- The Brothers Karamazov ----------------
  monastery: cfg('karamazov-monastery', {
    bg: '#120e0a',
    fog: { color: '#1f1913', near: 8, far: 22 },
    accent: '#e0b46a',
    lights: [
      { type: 'hemi', sky: '#c9a478', ground: '#17120e', intensity: 0.8 },
      { type: 'dir', color: '#ffd29a', intensity: 1.7, pos: [-2.6, 5.2, 3.8] },
      { type: 'point', color: '#ffbe6e', intensity: 16, pos: [-0.1, 1.5, 0.6], distance: 7 },
      { type: 'point', color: '#7da0d9', intensity: 7, pos: [2.4, 2.2, 0.8], distance: 7 }
    ],
    fx: { dust: 0.4 },
    fxColor: '#ffe4b8',
    flicker: { color: '#ffb562', intensity: 12, pos: [-0.1, 1.35, -1.5] }
  }),
  house: cfg('karamazov-house', {
    bg: '#160e0b',
    fog: { color: '#291812', near: 8, far: 22 },
    accent: '#e08a54',
    lights: [
      { type: 'hemi', sky: '#e2ae7c', ground: '#1d130e', intensity: 0.88 },
      { type: 'dir', color: '#ffc98f', intensity: 1.8, pos: [-3.0, 5.2, 3.8] },
      { type: 'point', color: '#ffb166', intensity: 19, pos: [0.1, 2.3, -0.2], distance: 8 },
      { type: 'point', color: '#ff8c4e', intensity: 10, pos: [3.0, 0.9, 1.8], distance: 5 }
    ],
    fx: { dust: 0.35, embers: 0.25 },
    fxColor: '#ffe1b3',
    emitter: [3.0, 0.8, -1.8],
    flicker: { color: '#ff9a55', intensity: 12, pos: [3.0, 0.9, -1.8] }
  }),
  court: cfg('karamazov-court', {
    bg: '#130b0b',
    fog: { color: '#241414', near: 8, far: 23 },
    accent: '#d98b6a',
    camera: { pos: [0, 2.0, 6.1], look: [0, 1.15, 0], fov: 38 },
    lights: [
      { type: 'hemi', sky: '#d7a383', ground: '#1b1010', intensity: 0.82 },
      { type: 'dir', color: '#ffd1a6', intensity: 1.7, pos: [0.5, 5.5, 3.8] },
      { type: 'point', color: '#ffb370', intensity: 15, pos: [0, 2.2, 0.6], distance: 9 },
      { type: 'point', color: '#7a96d9', intensity: 7, pos: [-2.6, 2.4, 1.2], distance: 8 }
    ],
    fx: { dust: 0.35 },
    fxColor: '#ffe0b8'
  }),
  snow: cfg('karamazov-snow', {
    bg: '#0d1626',
    fog: { color: '#1c2c44', near: 8, far: 26 },
    accent: '#a9c6e8',
    lights: [
      { type: 'hemi', sky: '#9cb7e8', ground: '#1b2331', intensity: 0.9 },
      { type: 'dir', color: '#c8dcff', intensity: 1.8, pos: [-2.5, 5.5, 3.8] },
      { type: 'point', color: '#ffc47e', intensity: 13, pos: [-2.6, 2.3, 0.5], distance: 7 },
      { type: 'point', color: '#ffc47e', intensity: 11, pos: [2.4, 2.2, 0.8], distance: 7 }
    ],
    fx: { snow: 0.95, dust: 0.2 },
    fxColor: '#ffffff'
  }),

  // ---------------- Luca: A Study in Ego ----------------
  mirror: cfg('luca-mirror', {
    bg: '#0c0810',
    fog: { color: '#160d18', near: 8, far: 22 },
    accent: '#ff5b5b',
    lights: [
      { type: 'hemi', sky: '#776b91', ground: '#120a16', intensity: 0.72 },
      { type: 'dir', color: '#c7d4ff', intensity: 1.5, pos: [-2.5, 5.0, 3.8] },
      { type: 'point', color: '#ff5b5b', intensity: 13, pos: [1.2, 1.9, 0.8], distance: 7 },
      { type: 'point', color: '#ffc37a', intensity: 9, pos: [-2.3, 1.4, 0.8], distance: 6 }
    ],
    fx: { dust: 0.35 },
    fxColor: '#ffd0d0',
    pulse: { name: 'MirrorGlass', amount: 0.015, speed: 1.2 }
  }),
  childhood: cfg('luca-childhood', {
    bg: '#2a1f12',
    fog: { color: '#5a4020', near: 10, far: 28 },
    accent: '#ffd166',
    lights: [
      { type: 'hemi', sky: '#ffe2a0', ground: '#4a3520', intensity: 1.05 },
      { type: 'dir', color: '#ffe2a2', intensity: 2.4, pos: [-2.8, 5.5, 3.8] },
      { type: 'point', color: '#ffcf7a', intensity: 12, pos: [-1.5, 2.3, 0.5], distance: 8 }
    ],
    fx: { dust: 0.35 },
    fxColor: '#fff0c2'
  }),
  youth: cfg('luca-youth', {
    bg: '#0a1019',
    fog: { color: '#121f31', near: 8, far: 22 },
    accent: '#8cc8ff',
    lights: [
      { type: 'hemi', sky: '#7fa8d9', ground: '#101722', intensity: 0.78 },
      { type: 'dir', color: '#bfd9ff', intensity: 1.55, pos: [2.5, 5.2, 3.6] },
      { type: 'point', color: '#78c6ff', intensity: 13, pos: [-0.4, 1.5, 0.9], distance: 6 },
      { type: 'point', color: '#ffd18f', intensity: 7, pos: [-2.6, 2.0, 1.2], distance: 7 }
    ],
    fx: { dust: 0.28 },
    fxColor: '#cfe6ff'
  }),
  chaos: cfg('luca-chaos', {
    bg: '#08050a',
    fog: { color: '#17080c', near: 7, far: 21 },
    accent: '#ff4354',
    camera: { pos: [0, 1.9, 6.1], look: [0, 1.2, 0], fov: 39 },
    lights: [
      { type: 'hemi', sky: '#6e3d55', ground: '#0a060a', intensity: 0.6 },
      { type: 'dir', color: '#e0a8c0', intensity: 1.25, pos: [-2.5, 5.0, 3.8] },
      { type: 'point', color: '#ff4354', intensity: 22, pos: [0, 1.5, -1.4], distance: 8 },
      { type: 'point', color: '#7fb2ff', intensity: 8, pos: [2.3, 2.3, 1.6], distance: 7 }
    ],
    fx: { shards: 0.7, embers: 0.5, dust: 0.2 },
    fxColor: '#ff8f9c',
    floatPrefix: 'Shard',
    pulse: { name: 'RiftCore', amount: 0.08, speed: 3.4 }
  })
};

export const STAGE_CONFIG = {
  camera: baseCam,
  maxPixelRatio: 1.6,
  cast: {
    anchors: {
      left: [-1.3, 0, 0.85],
      center: [0, 0, 0.95],
      right: [1.3, 0, 0.85]
    },
    portraitAnchors: {
      left: [-0.58, 0, 0.85],
      center: [0, 0, 0.95],
      right: [0.58, 0, 0.85]
    }
  }
};
