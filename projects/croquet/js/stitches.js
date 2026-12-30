/* Crochet Studio 3D — stitch catalogue, 25 guided steps and 3D hook paths */

const P = (x, y, z, ry = -0.3) => ({ x, y, z, ry });

export const STITCHES = Object.freeze([
  {
    id: 'knot',
    key: 'stitchKnot',
    usKey: 'termSlipKnot',
    ukKey: 'termSlipKnot',
    color: '#ffbf94',
    lvl: 1,
    preview: 'assets/stitches/knot.webp',
    tipKey: 'tipKnot',
    mistakeKey: 'mistakeKnot',
    steps: [
      {
        titleKey: 'stepKnot0Title', descKey: 'stepKnot0Desc', node: 'knot_s0',
        hook: [P(0.72, 0.44, 0.22, -0.25), P(0.18, 0.36, 0.06, -0.4)]
      },
      {
        titleKey: 'stepKnot1Title', descKey: 'stepKnot1Desc', node: 'knot_s1',
        hook: [P(0.58, 0.32, 0.34, -0.2), P(0.02, 0.3, 0.28, -0.1), P(-0.4, 0.2, 0.12, 0.1)]
      },
      {
        titleKey: 'stepKnot2Title', descKey: 'stepKnot2Desc', node: 'knot_s2',
        hook: [P(0.56, 0.34, 0.22, -0.35), P(0.2, 0.28, 0.2, -0.45)]
      }
    ]
  },
  {
    id: 'chain',
    key: 'stitchChain',
    usKey: 'termChain',
    ukKey: 'termChain',
    color: '#f2a7b3',
    lvl: 1,
    preview: 'assets/stitches/chain.webp',
    tipKey: 'tipChain',
    mistakeKey: 'mistakeChain',
    steps: [
      {
        titleKey: 'stepChain0Title', descKey: 'stepChain0Desc', node: 'chain_s0',
        hook: [P(0.42, 0.34, 0.16, -0.25), P(-0.12, 0.24, 0.12, -0.3)]
      },
      {
        titleKey: 'stepChain1Title', descKey: 'stepChain1Desc', node: 'chain_s1',
        hook: [P(0.46, 0.3, 0.22, -0.2), P(0.16, 0.44, 0.26, -0.45)]
      },
      {
        titleKey: 'stepChain2Title', descKey: 'stepChain2Desc', node: 'chain_s2',
        hook: [P(0.36, 0.34, 0.2, -0.2), P(-0.16, 0.24, 0.14, -0.25)]
      },
      {
        titleKey: 'stepChain3Title', descKey: 'stepChain3Desc', node: 'chain_s3',
        hook: [P(-0.62, 0.34, 0.14, -0.2), P(0.55, 0.34, 0.14, -0.25)]
      }
    ]
  },
  {
    id: 'slst',
    key: 'stitchSlst',
    usKey: 'termSlipStitch',
    ukKey: 'termSlipStitch',
    color: '#8fd6bb',
    lvl: 2,
    preview: 'assets/stitches/slst.webp',
    tipKey: 'tipSlst',
    mistakeKey: 'mistakeSlst',
    steps: [
      {
        titleKey: 'stepSlst0Title', descKey: 'stepSlst0Desc', node: 'slst_s0',
        hook: [P(0.7, 0.36, 0.16, -0.2), P(0.36, 0.24, 0.08, -0.3)]
      },
      {
        titleKey: 'stepSlst1Title', descKey: 'stepSlst1Desc', node: 'slst_s1',
        hook: [P(0.68, 0.36, 0.24, -0.2), P(0.3, 0.28, 0.2, -0.35)]
      },
      {
        titleKey: 'stepSlst2Title', descKey: 'stepSlst2Desc', node: 'slst_s2',
        hook: [P(0.56, 0.3, 0.14, -0.2), P(0.05, 0.22, 0.1, -0.25)]
      }
    ]
  },
  {
    id: 'sc',
    key: 'stitchSc',
    usKey: 'termSc',
    ukKey: 'termScUk',
    color: '#b7a6ec',
    lvl: 2,
    preview: 'assets/stitches/sc.webp',
    tipKey: 'tipSc',
    mistakeKey: 'mistakeSc',
    steps: [
      {
        titleKey: 'stepSc0Title', descKey: 'stepSc0Desc', node: 'sc_s0',
        hook: [P(0.62, 0.38, 0.18, -0.2), P(0.14, 0.26, 0.08, -0.3)]
      },
      {
        titleKey: 'stepSc1Title', descKey: 'stepSc1Desc', node: 'sc_s1',
        hook: [P(0.66, 0.38, 0.3, -0.2), P(0.24, 0.34, 0.28, -0.3)]
      },
      {
        titleKey: 'stepSc2Title', descKey: 'stepSc2Desc', node: 'sc_s2',
        hook: [P(0.64, 0.38, 0.42, -0.2), P(0.34, 0.5, 0.46, -0.45)]
      },
      {
        titleKey: 'stepSc3Title', descKey: 'stepSc3Desc', node: 'sc_s3',
        hook: [P(0.62, 0.36, 0.48, -0.2), P(0.42, 0.3, 0.34, -0.25)]
      }
    ]
  },
  {
    id: 'hdc',
    key: 'stitchHdc',
    usKey: 'termHdc',
    ukKey: 'termHdcUk',
    color: '#9ccfe8',
    lvl: 3,
    preview: 'assets/stitches/hdc.webp',
    tipKey: 'tipHdc',
    mistakeKey: 'mistakeHdc',
    steps: [
      {
        titleKey: 'stepHdc0Title', descKey: 'stepHdc0Desc', node: 'hdc_s0',
        hook: [P(0.58, 0.42, 0.46, -0.2), P(0.28, 0.52, 0.5, -0.45)]
      },
      {
        titleKey: 'stepHdc1Title', descKey: 'stepHdc1Desc', node: 'hdc_s1',
        hook: [P(0.64, 0.4, 0.5, -0.25), P(0.32, 0.42, 0.5, -0.35)]
      },
      {
        titleKey: 'stepHdc2Title', descKey: 'stepHdc2Desc', node: 'hdc_s2',
        hook: [P(0.66, 0.42, 0.58, -0.25), P(0.38, 0.34, 0.5, -0.3)]
      }
    ]
  },
  {
    id: 'dc',
    key: 'stitchDc',
    usKey: 'termDc',
    ukKey: 'termDcUk',
    color: '#ee8fa4',
    lvl: 3,
    preview: 'assets/stitches/dc.webp',
    tipKey: 'tipDc',
    mistakeKey: 'mistakeDc',
    steps: [
      {
        titleKey: 'stepDc0Title', descKey: 'stepDc0Desc', node: 'dc_s0',
        hook: [P(0.58, 0.44, 0.54, -0.2), P(0.28, 0.54, 0.58, -0.45)]
      },
      {
        titleKey: 'stepDc1Title', descKey: 'stepDc1Desc', node: 'dc_s1',
        hook: [P(0.64, 0.42, 0.56, -0.25), P(0.32, 0.44, 0.54, -0.35)]
      },
      {
        titleKey: 'stepDc2Title', descKey: 'stepDc2Desc', node: 'dc_s2',
        hook: [P(0.66, 0.42, 0.62, -0.25), P(0.46, 0.5, 0.6, -0.35)]
      },
      {
        titleKey: 'stepDc3Title', descKey: 'stepDc3Desc', node: 'dc_s3',
        hook: [P(0.66, 0.42, 0.68, -0.25), P(0.42, 0.38, 0.64, -0.35)]
      }
    ]
  },
  {
    id: 'magic',
    key: 'stitchMagic',
    usKey: 'termMagic',
    ukKey: 'termMagic',
    color: '#ffd166',
    lvl: 4,
    preview: 'assets/stitches/magic.webp',
    tipKey: 'tipMagic',
    mistakeKey: 'mistakeMagic',
    steps: [
      {
        titleKey: 'stepMagic0Title', descKey: 'stepMagic0Desc', node: 'magic_s0',
        hook: [P(0.56, 0.44, 0.2, -0.2), P(0.05, 0.42, 0.12, -0.3)]
      },
      {
        titleKey: 'stepMagic1Title', descKey: 'stepMagic1Desc', node: 'magic_s1',
        hook: [P(0.64, 0.42, 0.28, -0.25), P(0.22, 0.32, 0.2, -0.35)]
      },
      {
        titleKey: 'stepMagic2Title', descKey: 'stepMagic2Desc', node: 'magic_s2',
        hook: [P(0.66, 0.42, 0.25, -0.2), P(-0.45, 0.38, 0.18, 0)]
      },
      {
        titleKey: 'stepMagic3Title', descKey: 'stepMagic3Desc', node: 'magic_s3',
        hook: [P(0.54, 0.35, 0.16, -0.25), P(0.92, 0.28, 0.08, -0.15)]
      }
    ]
  }
]);

export const TOTAL_STEPS = STITCHES.reduce((sum, stitch) => sum + stitch.steps.length, 0);

export function getStitch(idOrIndex) {
  if (typeof idOrIndex === 'number') return STITCHES[idOrIndex] || STITCHES[0];
  return STITCHES.find((stitch) => stitch.id === idOrIndex) || STITCHES[0];
}

export function allStepNodes() {
  return STITCHES.flatMap((stitch) => stitch.steps.map((step) => step.node));
}

export function hookPositions(step, progress) {
  const path = step && Array.isArray(step.hook) && step.hook.length ? step.hook : [P(0.55, 0.36, 0.2)];
  const p = Math.max(0, Math.min(1, Number(progress) || 0));
  if (path.length === 1) return { ...path[0] };
  const segments = path.length - 1;
  const scaled = p * segments;
  const index = Math.min(segments - 1, Math.floor(scaled));
  const local = scaled - index;
  const a = path[index];
  const b = path[index + 1];
  const ease = local * local * (3 - 2 * local);
  return {
    x: a.x + (b.x - a.x) * ease,
    y: a.y + (b.y - a.y) * ease,
    z: a.z + (b.z - a.z) * ease,
    ry: (a.ry || 0) + ((b.ry || 0) - (a.ry || 0)) * ease
  };
}
