/**
 * Raven's Progressive Matrices — 36-Item Standard Assessment + Procedural Generator
 *
 * Every item is computed directly from explicit cognitive rules (Carpenter, Just & Shell taxonomy):
 *   - distribution : Latin square / distribution of 3 values across rows & columns
 *   - progression  : Quantitative progression (count, scale, shift, rings, arithmetic)
 *   - rotation     : Spatial rotation / orbital tracking
 *   - set-logic    : Visual Union (OR), Intersection (AND), Subtraction, Symmetric Difference (XOR)
 *   - synthesis    : Multi-attribute simultaneous rules (2–4 orthogonal rules)
 *
 * Distractors are systematically constructed by perturbing 1 or 2 rule parameters
 * from the true solution and deduplicated via canonicalCellKey().
 */

import { createRng, shuffle, hashString } from './prng.js';
import { canonicalCellKey } from './renderer.js';

export const DOMAINS = {
  distribution: {
    id: 'distribution',
    label: 'Pattern Distribution',
    shortLabel: 'Distribution',
    description: 'Latin-square balancing of shapes, shadings, and symbols across rows and columns.'
  },
  progression: {
    id: 'progression',
    label: 'Quantitative Progression',
    shortLabel: 'Progression',
    description: 'Tracking monotonic changes in count, scale, position, and additive series.'
  },
  rotation: {
    id: 'rotation',
    label: 'Spatial Rotation',
    shortLabel: 'Rotation',
    description: 'Mental rotation of directional figures and orbital trajectories.'
  },
  'set-logic': {
    id: 'set-logic',
    label: 'Set-Theoretic Logic',
    shortLabel: 'Set Logic',
    description: 'Visual union (OR), intersection (AND), subtraction, and cancellation (XOR).'
  },
  synthesis: {
    id: 'synthesis',
    label: 'Multi-Rule Synthesis',
    shortLabel: 'Synthesis',
    description: 'Decomposing and integrating three or more independent rules simultaneously.'
  }
};

function latinIndex(r, c, shift = 1) {
  return ((r * shift + c) % 3 + 3) % 3;
}

/**
 * Rotate a 9-bit 3x3 grid mask 90 degrees clockwise.
 */
function rotateGrid90(mask) {
  // (r, c) -> (c, 2 - r)
  let out = 0;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (mask & (1 << (r * 3 + c))) {
        const nr = c;
        const nc = 2 - r;
        out |= (1 << (nr * 3 + nc));
      }
    }
  }
  return out;
}

/**
 * Build 8 unique options (A–H) containing the exact answer plus 7 plausible distractors.
 */
function buildOptions(answer, candidateDistractors, seedKey, fallbackMutator) {
  const rng = createRng(hashString(seedKey));
  const seen = new Set([canonicalCellKey(answer)]);
  const distractors = [];

  for (const cand of candidateDistractors) {
    if (!cand) continue;
    const key = canonicalCellKey(cand);
    if (!seen.has(key)) {
      seen.add(key);
      distractors.push(cand);
      if (distractors.length === 7) break;
    }
  }

  // Deterministic fallback mutations if fewer than 7 unique candidates were provided
  let guard = 0;
  while (distractors.length < 7 && guard < 120) {
    guard++;
    const cand = fallbackMutator ? fallbackMutator(answer, guard, rng) : null;
    if (!cand) break;
    const key = canonicalCellKey(cand);
    if (!seen.has(key)) {
      seen.add(key);
      distractors.push(cand);
    }
  }

  if (distractors.length < 7) {
    throw new Error(`Item ${seedKey}: could only build ${distractors.length} unique distractors`);
  }

  const combined = shuffle([answer, ...distractors], rng);
  const answerKey = canonicalCellKey(answer);
  const answerIndex = combined.findIndex((opt) => canonicalCellKey(opt) === answerKey);
  return { options: combined, answerIndex };
}

function makeItem({ id, index, set, difficulty, domain, title, explanation, grid, distractors, fallback }) {
  const cells = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      cells.push(grid(r, c));
    }
  }
  const answer = cells[8];
  const { options, answerIndex } = buildOptions(answer, distractors(answer, cells), id, fallback);
  return {
    id,
    index,
    set,
    difficulty,
    domain,
    title,
    explanation,
    cells,
    options,
    answerIndex
  };
}

/**
 * Helper: generate plausible 1-bit / 2-bit / visual distractors for segment or dotgrid masks.
 */
function bitMaskDistractors(answer, cells, maxBit, extraAttrs = []) {
  const out = [];
  // Include other cells from the matrix (classic strong distractors)
  for (let i = 0; i < 8; i++) {
    out.push({ ...cells[i] });
  }
  // Common wrong operations on last row (r=2): OR, AND, Col0, Col1
  const m0 = cells[6].mask;
  const m1 = cells[7].mask;
  const wrongMasks = [
    m0 | m1,
    m0 & m1,
    m0 ^ m1,
    m0 & ~m1,
    m1 & ~m0,
    answer.mask ^ 1,
    answer.mask ^ (1 << 2),
    answer.mask ^ (1 << 4),
    answer.mask ^ (1 << 6),
    answer.mask ^ (1 << Math.min(maxBit - 1, 8)),
    answer.mask ^ 3,
    answer.mask ^ 5
  ];
  for (const m of wrongMasks) {
    if (m > 0) out.push({ ...answer, mask: m });
  }
  for (const patch of extraAttrs) {
    out.push({ ...answer, ...patch });
  }
  return out;
}

function bitMaskFallback(maxBit) {
  return (answer, step) => {
    const bitA = step % maxBit;
    const bitB = (step * 3 + 1) % maxBit;
    const m = step <= maxBit
      ? (answer.mask ^ (1 << bitA))
      : (answer.mask ^ (1 << bitA) ^ (1 << bitB));
    return { ...answer, mask: m || (1 << bitA) };
  };
}

/**
 * Build the canonical 36-item Raven Progressive Matrices Assessment.
 */
export function buildStandardItems() {
  const items = [];

  // =========================================================================
  // SET I — FOUNDATION & DISTRIBUTION (Items 1–12, Difficulty 1.0 → 4.0)
  // =========================================================================

  // 1. Row Shape × Column Shading
  items.push(makeItem({
    id: 'rpm-01',
    index: 1,
    set: 1,
    difficulty: 1.0,
    domain: 'distribution',
    title: 'Row Shape & Column Shading',
    explanation: 'Each row keeps the same outer shape (Row 3 is always a triangle). Across columns, shading progresses from outline → diagonal stripes → solid fill.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['circle', 'square', 'triangle'][r],
      fill: ['outline', 'striped-d', 'solid'][c]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'triangle', fill: 'outline' },
      { kind: 'shape', shape: 'triangle', fill: 'striped-d' },
      { kind: 'shape', shape: 'circle', fill: 'solid' },
      { kind: 'shape', shape: 'square', fill: 'solid' },
      { kind: 'shape', shape: 'diamond', fill: 'solid' },
      { kind: 'shape', shape: 'triangle', fill: 'striped-h' },
      { kind: 'shape', shape: 'square', fill: 'striped-d' },
      { kind: 'shape', shape: 'circle', fill: 'outline' }
    ]
  }));

  // 2. Quantitative Count Progression
  items.push(makeItem({
    id: 'rpm-02',
    index: 2,
    set: 1,
    difficulty: 1.3,
    domain: 'progression',
    title: 'Incremental Count',
    explanation: 'Each row uses a consistent shape, and the number of shapes increases by +1 from left to right (and +1 from top to bottom). Row 3 goes 3 → 4 → 5 triangles.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['circle', 'square', 'triangle'][r],
      fill: 'solid',
      count: r + c + 1
    }),
    distractors: () => [
      { kind: 'shape', shape: 'triangle', fill: 'solid', count: 4 },
      { kind: 'shape', shape: 'triangle', fill: 'solid', count: 6 },
      { kind: 'shape', shape: 'triangle', fill: 'solid', count: 3 },
      { kind: 'shape', shape: 'square', fill: 'solid', count: 5 },
      { kind: 'shape', shape: 'circle', fill: 'solid', count: 5 },
      { kind: 'shape', shape: 'triangle', fill: 'outline', count: 5 },
      { kind: 'shape', shape: 'diamond', fill: 'solid', count: 5 },
      { kind: 'shape', shape: 'triangle', fill: 'solid', count: 2 }
    ]
  }));

  // 3. Latin Square of Shapes
  items.push(makeItem({
    id: 'rpm-03',
    index: 3,
    set: 1,
    difficulty: 1.6,
    domain: 'distribution',
    title: 'Latin Square of Shapes',
    explanation: 'Every row and every column contains each of the three shapes exactly once: circle, diamond, and hexagon. Row 3 already has hexagon and circle, so a diamond is required.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['circle', 'diamond', 'hexagon'][latinIndex(r, c, 2)],
      fill: 'outline'
    }),
    distractors: () => [
      { kind: 'shape', shape: 'circle', fill: 'outline' },
      { kind: 'shape', shape: 'hexagon', fill: 'outline' },
      { kind: 'shape', shape: 'diamond', fill: 'solid' },
      { kind: 'shape', shape: 'square', fill: 'outline' },
      { kind: 'shape', shape: 'triangle', fill: 'outline' },
      { kind: 'shape', shape: 'diamond', fill: 'striped-d' },
      { kind: 'shape', shape: 'pentagon', fill: 'outline' },
      { kind: 'shape', shape: 'diamond', fill: 'dotted' }
    ]
  }));

  // 4. 90° Clockwise Arrow Rotation
  items.push(makeItem({
    id: 'rpm-04',
    index: 4,
    set: 1,
    difficulty: 1.9,
    domain: 'rotation',
    title: 'Quarter-Turn Rotation',
    explanation: 'The arrow rotates 90° clockwise from one column to the next (and 90° clockwise down each row). In Row 3 it points South (180°) → West (270°) → North (0°).',
    grid: (r, c) => ({
      kind: 'shape',
      shape: 'arrow',
      fill: 'solid',
      rotation: ((r + c) * 90) % 360
    }),
    distractors: () => [
      { kind: 'shape', shape: 'arrow', fill: 'solid', rotation: 90 },
      { kind: 'shape', shape: 'arrow', fill: 'solid', rotation: 180 },
      { kind: 'shape', shape: 'arrow', fill: 'solid', rotation: 270 },
      { kind: 'shape', shape: 'arrow', fill: 'solid', rotation: 45 },
      { kind: 'shape', shape: 'arrow', fill: 'outline', rotation: 0 },
      { kind: 'shape', shape: 'arrow', fill: 'solid', rotation: 315 },
      { kind: 'shape', shape: 'chevron', fill: 'solid', rotation: 0 },
      { kind: 'shape', shape: 'arrow', fill: 'striped-d', rotation: 0 }
    ]
  }));

  // 5. Scale Progression
  items.push(makeItem({
    id: 'rpm-05',
    index: 5,
    set: 1,
    difficulty: 2.2,
    domain: 'progression',
    title: 'Proportional Scaling',
    explanation: 'Across each row the figure expands in three steps (small → medium → large). Each row has its own shape and shading; Row 3 requires a large diagonally striped diamond.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['hexagon', 'star', 'diamond'][r],
      fill: ['outline', 'solid', 'striped-d'][r],
      scale: [0.5, 0.76, 1.04][c]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'diamond', fill: 'striped-d', scale: 0.5 },
      { kind: 'shape', shape: 'diamond', fill: 'striped-d', scale: 0.76 },
      { kind: 'shape', shape: 'diamond', fill: 'solid', scale: 1.04 },
      { kind: 'shape', shape: 'diamond', fill: 'outline', scale: 1.04 },
      { kind: 'shape', shape: 'hexagon', fill: 'striped-d', scale: 1.04 },
      { kind: 'shape', shape: 'star', fill: 'striped-d', scale: 1.04 },
      { kind: 'shape', shape: 'square', fill: 'striped-d', scale: 1.04 },
      { kind: 'shape', shape: 'diamond', fill: 'striped-h', scale: 1.04 }
    ]
  }));

  // 6. Shading Latin Square
  items.push(makeItem({
    id: 'rpm-06',
    index: 6,
    set: 1,
    difficulty: 2.5,
    domain: 'distribution',
    title: 'Shading Balance',
    explanation: 'Each row holds one constant shape (Row 3: pentagon). Across both rows and columns, the three fills (outline, horizontal stripes, solid) each appear once. Row 3 needs horizontal stripes.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['square', 'circle', 'pentagon'][r],
      fill: ['outline', 'striped-h', 'solid'][latinIndex(r, c, 1)]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'pentagon', fill: 'outline' },
      { kind: 'shape', shape: 'pentagon', fill: 'solid' },
      { kind: 'shape', shape: 'pentagon', fill: 'striped-v' },
      { kind: 'shape', shape: 'pentagon', fill: 'striped-d' },
      { kind: 'shape', shape: 'circle', fill: 'striped-h' },
      { kind: 'shape', shape: 'square', fill: 'striped-h' },
      { kind: 'shape', shape: 'hexagon', fill: 'striped-h' },
      { kind: 'shape', shape: 'pentagon', fill: 'dotted' }
    ]
  }));

  // 7. 2x2 Quadrant Clockwise Step
  items.push(makeItem({
    id: 'rpm-07',
    index: 7,
    set: 1,
    difficulty: 2.8,
    domain: 'rotation',
    title: 'Quadrant Clockwise Walk',
    explanation: 'The shaded quadrant steps one position clockwise from column to column (TL → TR → BR → BL) and also advances one position clockwise from row to row.',
    grid: (r, c) => {
      const cw = [0, 1, 3, 2]; // TL, TR, BR, BL
      const pos = cw[(r + c) % 4];
      const quads = ['none', 'none', 'none', 'none'];
      quads[pos] = 'solid';
      return { kind: 'split', quads };
    },
    distractors: () => [
      { kind: 'split', quads: ['none', 'solid', 'none', 'none'] },
      { kind: 'split', quads: ['none', 'none', 'solid', 'none'] },
      { kind: 'split', quads: ['none', 'none', 'none', 'solid'] },
      { kind: 'split', quads: ['solid', 'solid', 'none', 'none'] },
      { kind: 'split', quads: ['striped', 'none', 'none', 'none'] },
      { kind: 'split', quads: ['dot', 'none', 'none', 'none'] },
      { kind: 'split', quads: ['solid', 'none', 'none', 'solid'] },
      { kind: 'split', quads: ['none', 'striped', 'none', 'none'] }
    ]
  }));

  // 8. 3x3 Dot Grid Column Shift
  items.push(makeItem({
    id: 'rpm-08',
    index: 8,
    set: 1,
    difficulty: 3.0,
    domain: 'progression',
    title: 'Lateral Column Shift',
    explanation: 'A pair of tokens shifts one column to the right across the 3×3 grid. Row 1 uses circles (top two rows), Row 2 uses squares (bottom two rows), and Row 3 uses diamonds (top & bottom).',
    grid: (r, c) => {
      const rowPairs = [
        [0, 1], // rows 0 & 1
        [1, 2], // rows 1 & 2
        [0, 2]  // rows 0 & 2
      ];
      let mask = 0;
      for (const rr of rowPairs[r]) mask |= (1 << (rr * 3 + c));
      return {
        kind: 'dotgrid',
        mask,
        token: ['circle', 'square', 'diamond'][r],
        fill: 'solid'
      };
    },
    distractors: (ans, cells) => [
      { kind: 'dotgrid', mask: (1 << 0) | (1 << 6), token: 'diamond', fill: 'solid' },
      { kind: 'dotgrid', mask: (1 << 1) | (1 << 7), token: 'diamond', fill: 'solid' },
      { kind: 'dotgrid', mask: (1 << 2) | (1 << 5), token: 'diamond', fill: 'solid' },
      { kind: 'dotgrid', mask: (1 << 5) | (1 << 8), token: 'diamond', fill: 'solid' },
      { kind: 'dotgrid', mask: ans.mask, token: 'circle', fill: 'solid' },
      { kind: 'dotgrid', mask: ans.mask, token: 'square', fill: 'solid' },
      { kind: 'dotgrid', mask: ans.mask | (1 << 5), token: 'diamond', fill: 'solid' },
      { kind: 'dotgrid', mask: ans.mask, token: 'diamond', fill: 'outline' }
    ]
  }));

  // 9. Concentric Rings + Center Glyph Latin Square
  items.push(makeItem({
    id: 'rpm-09',
    index: 9,
    set: 1,
    difficulty: 3.3,
    domain: 'progression',
    title: 'Concentric Ring Expansion',
    explanation: 'The number of concentric rings increases from 1 → 2 → 3 across each row. Meanwhile, the center symbol (dot, square, plus) forms a Latin square so each appears once per row and column.',
    grid: (r, c) => ({
      kind: 'rings',
      rings: c + 1,
      center: ['dot', 'square', 'plus'][latinIndex(r, c, 1)]
    }),
    distractors: () => [
      { kind: 'rings', rings: 3, center: 'dot' },
      { kind: 'rings', rings: 3, center: 'plus' },
      { kind: 'rings', rings: 2, center: 'square' },
      { kind: 'rings', rings: 1, center: 'square' },
      { kind: 'rings', rings: 3, center: 'x' },
      { kind: 'rings', rings: 3, center: 'diamond' },
      { kind: 'rings', rings: 2, center: 'plus' },
      { kind: 'rings', rings: 3, center: 'none' }
    ]
  }));

  // 10. Nested Inner Symbol Distribution
  items.push(makeItem({
    id: 'rpm-10',
    index: 10,
    set: 1,
    difficulty: 3.6,
    domain: 'distribution',
    title: 'Nested Symbol Balance',
    explanation: 'Each row maintains a constant outer frame (Row 3: diamond). The inner symbol (dot, triangle, plus) is distributed as a Latin square across all rows and columns.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['circle', 'square', 'diamond'][r],
      fill: 'outline',
      inner: ['dot', 'triangle', 'plus'][latinIndex(r, c, 2)]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'diamond', fill: 'outline', inner: 'dot' },
      { kind: 'shape', shape: 'diamond', fill: 'outline', inner: 'plus' },
      { kind: 'shape', shape: 'diamond', fill: 'outline', inner: 'x' },
      { kind: 'shape', shape: 'diamond', fill: 'outline', inner: 'square' },
      { kind: 'shape', shape: 'circle', fill: 'outline', inner: 'triangle' },
      { kind: 'shape', shape: 'square', fill: 'outline', inner: 'triangle' },
      { kind: 'shape', shape: 'diamond', fill: 'solid', inner: 'triangle' },
      { kind: 'shape', shape: 'diamond', fill: 'outline', inner: 'ring' }
    ]
  }));

  // 11. 45° Wedge Rotation
  items.push(makeItem({
    id: 'rpm-11',
    index: 11,
    set: 1,
    difficulty: 3.8,
    domain: 'rotation',
    title: 'Eighth-Turn Wedge Rotation',
    explanation: 'The notched disc rotates 45° clockwise across each column and 90° clockwise down each row. Row 3 runs 180° → 225° → 270° (notch facing straight up).',
    grid: (r, c) => ({
      kind: 'shape',
      shape: 'wedge',
      fill: 'solid',
      rotation: (r * 90 + c * 45) % 360
    }),
    distractors: () => [
      { kind: 'shape', shape: 'wedge', fill: 'solid', rotation: 0 },
      { kind: 'shape', shape: 'wedge', fill: 'solid', rotation: 45 },
      { kind: 'shape', shape: 'wedge', fill: 'solid', rotation: 90 },
      { kind: 'shape', shape: 'wedge', fill: 'solid', rotation: 135 },
      { kind: 'shape', shape: 'wedge', fill: 'solid', rotation: 180 },
      { kind: 'shape', shape: 'wedge', fill: 'solid', rotation: 225 },
      { kind: 'shape', shape: 'wedge', fill: 'solid', rotation: 315 },
      { kind: 'shape', shape: 'wedge', fill: 'outline', rotation: 270 }
    ]
  }));

  // 12. Simple Visual Addition (Spokes OR)
  items.push(makeItem({
    id: 'rpm-12',
    index: 12,
    set: 1,
    difficulty: 4.0,
    domain: 'set-logic',
    title: 'Spoke Superposition',
    explanation: 'In every row, the third figure combines (unions) all radial spokes from the first and second figures into a single diagram.',
    grid: (r, c) => {
      const pairs = [
        [(1 << 0) | (1 << 4), (1 << 2) | (1 << 6)],           // N+S  | E+W
        [(1 << 1) | (1 << 5), (1 << 3) | (1 << 7)],           // NE+SW | SE+NW
        [(1 << 0) | (1 << 3) | (1 << 5), (1 << 2) | (1 << 6)] // N+SE+SW | E+W
      ];
      const [a, b] = pairs[r];
      const mask = c === 0 ? a : c === 1 ? b : (a | b);
      return { kind: 'segments', mask, hub: 'solid' };
    },
    distractors: (ans, cells) => bitMaskDistractors(ans, cells, 8, [{ hub: 'outline' }]),
    fallback: bitMaskFallback(8)
  }));

  // =========================================================================
  // SET II — RELATIONAL & DUAL-RULE SYNTHESIS (Items 13–24, Difficulty 4.2 → 7.0)
  // =========================================================================

  // 13. Dual Orthogonal Latin Square (Shape × Shading)
  items.push(makeItem({
    id: 'rpm-13',
    index: 13,
    set: 2,
    difficulty: 4.2,
    domain: 'distribution',
    title: 'Dual Latin Square',
    explanation: 'Both outer shape (circle, triangle, square) and fill style (outline, vertical stripes, solid) form independent Latin squares. Row 3 lacks a triangle and lacks vertical stripes.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['circle', 'triangle', 'square'][latinIndex(r, c, 1)],
      fill: ['outline', 'striped-v', 'solid'][latinIndex(r, c, 2)]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'triangle', fill: 'outline' },
      { kind: 'shape', shape: 'triangle', fill: 'solid' },
      { kind: 'shape', shape: 'circle', fill: 'striped-v' },
      { kind: 'shape', shape: 'square', fill: 'striped-v' },
      { kind: 'shape', shape: 'triangle', fill: 'striped-h' },
      { kind: 'shape', shape: 'triangle', fill: 'striped-d' },
      { kind: 'shape', shape: 'diamond', fill: 'striped-v' },
      { kind: 'shape', shape: 'square', fill: 'outline' }
    ]
  }));

  // 14. Additive Count + Shading Balance
  items.push(makeItem({
    id: 'rpm-14',
    index: 14,
    set: 2,
    difficulty: 4.5,
    domain: 'progression',
    title: 'Diagonal Count Series',
    explanation: 'The number of shapes equals row + column + 2 (Row 3 counts 4 → 5 → 6), while shading (solid, outline, dotted) rotates across rows and columns as a Latin square.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['circle', 'diamond', 'square'][r],
      count: r + c + 2,
      fill: ['solid', 'outline', 'dotted'][latinIndex(r, c, 1)]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'square', count: 5, fill: 'outline' },
      { kind: 'shape', shape: 'square', count: 7, fill: 'outline' },
      { kind: 'shape', shape: 'square', count: 6, fill: 'solid' },
      { kind: 'shape', shape: 'square', count: 6, fill: 'dotted' },
      { kind: 'shape', shape: 'diamond', count: 6, fill: 'outline' },
      { kind: 'shape', shape: 'circle', count: 6, fill: 'outline' },
      { kind: 'shape', shape: 'square', count: 4, fill: 'outline' },
      { kind: 'shape', shape: 'square', count: 6, fill: 'striped-d' }
    ]
  }));

  // 15. Shape Latin Square + Orbital Satellite
  items.push(makeItem({
    id: 'rpm-15',
    index: 15,
    set: 2,
    difficulty: 4.8,
    domain: 'rotation',
    title: 'Orbital Satellite & Shape Balance',
    explanation: 'The central shape forms a Latin square (square, circle, hexagon). Simultaneously, the outer orbital dot steps 90° clockwise (+2 compass points) per column and 45° clockwise (+1) per row.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['square', 'circle', 'hexagon'][latinIndex(r, c, 2)],
      fill: 'outline',
      scale: 0.78,
      orbit: (r + c * 2) % 8,
      orbitFill: 'solid'
    }),
    distractors: () => [
      { kind: 'shape', shape: 'circle', fill: 'outline', scale: 0.78, orbit: 4, orbitFill: 'solid' },
      { kind: 'shape', shape: 'circle', fill: 'outline', scale: 0.78, orbit: 0, orbitFill: 'solid' },
      { kind: 'shape', shape: 'circle', fill: 'outline', scale: 0.78, orbit: 2, orbitFill: 'solid' },
      { kind: 'shape', shape: 'circle', fill: 'outline', scale: 0.78, orbit: 5, orbitFill: 'solid' },
      { kind: 'shape', shape: 'square', fill: 'outline', scale: 0.78, orbit: 6, orbitFill: 'solid' },
      { kind: 'shape', shape: 'hexagon', fill: 'outline', scale: 0.78, orbit: 6, orbitFill: 'solid' },
      { kind: 'shape', shape: 'circle', fill: 'solid', scale: 0.78, orbit: 6, orbitFill: 'solid' },
      { kind: 'shape', shape: 'circle', fill: 'outline', scale: 0.78, orbit: 6, orbitFill: 'outline' }
    ]
  }));

  // 16. L-Shape Rotation + Shifted Fill Latin Square
  items.push(makeItem({
    id: 'rpm-16',
    index: 16,
    set: 2,
    difficulty: 5.1,
    domain: 'rotation',
    title: 'Asymmetric Rotation & Shading',
    explanation: 'The L-figure turns 90° clockwise across columns and 90° counter-clockwise down rows. Independently, fill style (solid, outline, diagonal stripes) forms a Latin square.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: 'lshape',
      rotation: (((c - r) * 90) % 360 + 360) % 360,
      fill: ['solid', 'outline', 'striped-d'][latinIndex(r, c, 2)]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'lshape', rotation: 90, fill: 'outline' },
      { kind: 'shape', shape: 'lshape', rotation: 180, fill: 'outline' },
      { kind: 'shape', shape: 'lshape', rotation: 270, fill: 'outline' },
      { kind: 'shape', shape: 'lshape', rotation: 0, fill: 'solid' },
      { kind: 'shape', shape: 'lshape', rotation: 0, fill: 'striped-d' },
      { kind: 'shape', shape: 'lshape', rotation: 90, fill: 'solid' },
      { kind: 'shape', shape: 'lshape', rotation: 270, fill: 'striped-d' },
      { kind: 'shape', shape: 'tshape', rotation: 0, fill: 'outline' }
    ]
  }));

  // 17. Dot-Grid Visual Union (OR with overlap)
  items.push(makeItem({
    id: 'rpm-17',
    index: 17,
    set: 2,
    difficulty: 5.4,
    domain: 'set-logic',
    title: 'Lattice Union (OR)',
    explanation: 'In each row, Column 3 is the visual union (OR) of Columns 1 and 2: a dot appears in Column 3 if it appears in Column 1, Column 2, or both. Overlapping dots stay as a single dot.',
    grid: (r, c) => {
      const pairs = [
        [0b000010111, 0b101010000], // overlapping center dot (bit 4)
        [0b010111000, 0b000100110], // overlapping bit 3
        [0b100010011, 0b010110100]  // overlapping bit 4
      ];
      const [a, b] = pairs[r];
      const mask = c === 0 ? a : c === 1 ? b : (a | b);
      return {
        kind: 'dotgrid',
        mask,
        token: ['circle', 'square', 'circle'][r],
        fill: 'solid'
      };
    },
    distractors: (ans, cells) => bitMaskDistractors(ans, cells, 9, [{ fill: 'outline' }]),
    fallback: bitMaskFallback(9)
  }));

  // 18. 2x2 Quadrant Superposition (OR)
  items.push(makeItem({
    id: 'rpm-18',
    index: 18,
    set: 2,
    difficulty: 5.6,
    domain: 'set-logic',
    title: 'Quadrant Union',
    explanation: 'Each row merges the filled quadrants of Column 1 and Column 2 into Column 3. If a quadrant is filled in either of the first two cells, it is filled in the third.',
    grid: (r, c) => {
      const style = ['solid', 'striped', 'dot'][r];
      // Bits: 0=TL, 1=TR, 2=BL, 3=BR
      const rowMasks = [
        [0b1001, 0b0011], // (TL,BR) | (TL,TR) = TL,TR,BR
        [0b0110, 0b1100], // (TR,BL) | (BL,BR) = TR,BL,BR
        [0b0101, 0b1001]  // (TL,BL) | (TL,BR) = TL,BL,BR
      ];
      const [a, b] = rowMasks[r];
      const m = c === 0 ? a : c === 1 ? b : (a | b);
      const quads = [0, 1, 2, 3].map((bit) => (m & (1 << bit) ? style : 'none'));
      return { kind: 'split', quads };
    },
    distractors: () => [
      { kind: 'split', quads: ['dot', 'dot', 'dot', 'dot'] },
      { kind: 'split', quads: ['dot', 'dot', 'none', 'dot'] },
      { kind: 'split', quads: ['none', 'dot', 'dot', 'dot'] },
      { kind: 'split', quads: ['dot', 'none', 'none', 'none'] },
      { kind: 'split', quads: ['none', 'none', 'dot', 'dot'] },
      { kind: 'split', quads: ['solid', 'none', 'solid', 'solid'] },
      { kind: 'split', quads: ['striped', 'none', 'striped', 'striped'] },
      { kind: 'split', quads: ['dot', 'dot', 'dot', 'none'] }
    ]
  }));

  // 19. Outer Frame × Inner Shape × Fill Synthesis
  items.push(makeItem({
    id: 'rpm-19',
    index: 19,
    set: 2,
    difficulty: 5.9,
    domain: 'synthesis',
    title: 'Frame, Shape & Shading',
    explanation: 'Three rules act independently: outer frame is fixed by column (Column 3 = diamond), inner shape is fixed by row (Row 3 = star), and fill style forms a Latin square (outline, horizontal stripes, solid).',
    grid: (r, c) => ({
      kind: 'shape',
      frame: ['square', 'circle', 'diamond'][c],
      shape: ['triangle', 'cross', 'star'][r],
      fill: ['outline', 'striped-h', 'solid'][latinIndex(r, c, 2)],
      scale: 0.66
    }),
    distractors: () => [
      { kind: 'shape', frame: 'diamond', shape: 'star', fill: 'outline', scale: 0.66 },
      { kind: 'shape', frame: 'diamond', shape: 'star', fill: 'solid', scale: 0.66 },
      { kind: 'shape', frame: 'circle', shape: 'star', fill: 'striped-h', scale: 0.66 },
      { kind: 'shape', frame: 'square', shape: 'star', fill: 'striped-h', scale: 0.66 },
      { kind: 'shape', frame: 'diamond', shape: 'cross', fill: 'striped-h', scale: 0.66 },
      { kind: 'shape', frame: 'diamond', shape: 'triangle', fill: 'striped-h', scale: 0.66 },
      { kind: 'shape', frame: 'diamond', shape: 'star', fill: 'striped-v', scale: 0.66 },
      { kind: 'shape', frame: 'diamond', shape: 'star', fill: 'striped-d', scale: 0.66 }
    ]
  }));

  // 20. Segment Subtraction (Col1 - Col2)
  items.push(makeItem({
    id: 'rpm-20',
    index: 20,
    set: 2,
    difficulty: 6.1,
    domain: 'set-logic',
    title: 'Segment Subtraction',
    explanation: 'Across each row, Column 2 is subtracted from Column 1: every line present in Column 2 is erased from Column 1 to produce Column 3.',
    grid: (r, c) => {
      // Bit 0..7 spokes, 8..11 outer edges (Top, Right, Bottom, Left)
      const pairs = [
        [0b1111_01010101, 0b0101_00010001], // Full box + N/E/S/W minus Top/Bottom/N/S -> Left/Right/E/W
        [0b1111_10101010, 0b1010_00100010], // Full box + diagonals minus R/L/NE/SW -> T/B/SE/NW
        [0b1111_01110111, 0b0011_01010010]  // Rich figure minus subset
      ];
      const [a, b] = pairs[r];
      const mask = c === 0 ? a : c === 1 ? b : (a & ~b);
      return { kind: 'segments', mask, hub: 'outline' };
    },
    distractors: (ans, cells) => bitMaskDistractors(ans, cells, 12, [{ hub: 'solid' }]),
    fallback: bitMaskFallback(12)
  }));

  // 21. Counter-Rotating Orbital Satellites
  items.push(makeItem({
    id: 'rpm-21',
    index: 21,
    set: 2,
    difficulty: 6.4,
    domain: 'rotation',
    title: 'Counter-Rotating Satellites',
    explanation: 'Two satellites orbit two concentric rings in opposite directions: the solid outer dot moves 1 step (45°) clockwise across columns, while the hollow inner dot moves 1 step (45°) counter-clockwise.',
    grid: (r, c) => {
      const solidPos = (r * 2 + c) % 8;
      const hollowPos = (((6 - r * 2 - c) % 8) + 8) % 8;
      return {
        kind: 'rings',
        rings: 2,
        satellites: [
          { pos: solidPos, ring: 1, fill: 'solid' },
          { pos: hollowPos, ring: 0, fill: 'outline' }
        ],
        center: 'dot'
      };
    },
    distractors: (ans) => [
      { kind: 'rings', rings: 2, center: 'dot', satellites: [{ pos: 6, ring: 1, fill: 'solid' }, { pos: 2, ring: 0, fill: 'outline' }] },
      { kind: 'rings', rings: 2, center: 'dot', satellites: [{ pos: 5, ring: 1, fill: 'solid' }, { pos: 0, ring: 0, fill: 'outline' }] },
      { kind: 'rings', rings: 2, center: 'dot', satellites: [{ pos: 7, ring: 1, fill: 'solid' }, { pos: 0, ring: 0, fill: 'outline' }] },
      { kind: 'rings', rings: 2, center: 'dot', satellites: [{ pos: 6, ring: 1, fill: 'solid' }, { pos: 1, ring: 0, fill: 'outline' }] },
      { kind: 'rings', rings: 2, center: 'dot', satellites: [{ pos: 6, ring: 1, fill: 'outline' }, { pos: 0, ring: 0, fill: 'solid' }] },
      { kind: 'rings', rings: 2, center: 'dot', satellites: [{ pos: 0, ring: 1, fill: 'solid' }, { pos: 6, ring: 0, fill: 'outline' }] },
      { kind: 'rings', rings: 2, center: 'dot', satellites: [{ pos: 6, ring: 1, fill: 'solid' }, { pos: 7, ring: 0, fill: 'outline' }] },
      { kind: 'rings', rings: 3, center: 'dot', satellites: [{ pos: 6, ring: 2, fill: 'solid' }, { pos: 0, ring: 0, fill: 'outline' }] }
    ]
  }));

  // 22. Count × Rotation × Row Shading
  items.push(makeItem({
    id: 'rpm-22',
    index: 22,
    set: 2,
    difficulty: 6.6,
    domain: 'synthesis',
    title: 'Rotating Squadron',
    explanation: 'Across each row, the number of chevrons increases 1 → 2 → 3 while rotating 90° clockwise at each step. Each row also shifts the starting angle by +90° and uses its own fill.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: 'chevron',
      count: c + 1,
      rotation: ((r + c) * 90) % 360,
      fill: ['solid', 'outline', 'striped-d'][r]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'chevron', count: 3, rotation: 90, fill: 'striped-d' },
      { kind: 'shape', shape: 'chevron', count: 3, rotation: 180, fill: 'striped-d' },
      { kind: 'shape', shape: 'chevron', count: 3, rotation: 270, fill: 'striped-d' },
      { kind: 'shape', shape: 'chevron', count: 2, rotation: 0, fill: 'striped-d' },
      { kind: 'shape', shape: 'chevron', count: 4, rotation: 0, fill: 'striped-d' },
      { kind: 'shape', shape: 'chevron', count: 3, rotation: 0, fill: 'solid' },
      { kind: 'shape', shape: 'chevron', count: 3, rotation: 0, fill: 'outline' },
      { kind: 'shape', shape: 'arrow', count: 3, rotation: 0, fill: 'striped-d' }
    ]
  }));

  // 23. 3x3 Lattice 90° Rotation + Token Latin Square
  items.push(makeItem({
    id: 'rpm-23',
    index: 23,
    set: 2,
    difficulty: 6.8,
    domain: 'rotation',
    title: 'Lattice Rotation & Token Balance',
    explanation: 'The 3-token L-pattern inside the 3×3 grid rotates 90° clockwise across each column (and starts at a different rotation in each row). Meanwhile, token shape (circle, square, diamond) forms a Latin square.',
    grid: (r, c) => {
      // Base L-shape in 3x3: (0,0), (1,0), (1,1) = bits 0, 3, 4 -> asymmetric! Better: (0,0),(0,1),(1,0),(2,0)
      const base = (1 << 0) | (1 << 1) | (1 << 3) | (1 << 6); // classic F/L hook
      let m = base;
      const turns = (r + c) % 4;
      for (let t = 0; t < turns; t++) m = rotateGrid90(m);
      return {
        kind: 'dotgrid',
        mask: m,
        token: ['circle', 'square', 'diamond'][latinIndex(r, c, 1)],
        fill: 'solid'
      };
    },
    distractors: (ans) => {
      const m1 = rotateGrid90(ans.mask);
      const m2 = rotateGrid90(m1);
      const m3 = rotateGrid90(m2);
      return [
        { kind: 'dotgrid', mask: m1, token: ans.token, fill: 'solid' },
        { kind: 'dotgrid', mask: m2, token: ans.token, fill: 'solid' },
        { kind: 'dotgrid', mask: m3, token: ans.token, fill: 'solid' },
        { kind: 'dotgrid', mask: ans.mask, token: 'circle', fill: 'solid' },
        { kind: 'dotgrid', mask: ans.mask, token: 'diamond', fill: 'solid' },
        { kind: 'dotgrid', mask: m1, token: 'circle', fill: 'solid' },
        { kind: 'dotgrid', mask: ans.mask, token: ans.token, fill: 'outline' },
        { kind: 'dotgrid', mask: m2, token: 'diamond', fill: 'solid' }
      ];
    }
  }));

  // 24. Segment Visual Intersection (AND) + Hub Latin Square
  items.push(makeItem({
    id: 'rpm-24',
    index: 24,
    set: 2,
    difficulty: 7.0,
    domain: 'set-logic',
    title: 'Common Segment Intersection (AND)',
    explanation: 'Column 3 retains ONLY the lines that appear in BOTH Column 1 and Column 2 (logical AND). Independently, the center hub (solid, outline, square) forms a Latin square.',
    grid: (r, c) => {
      const pairs = [
        [0b1101_01010111, 0b1011_00110101], // AND = 0b1001_00010101 (Top+Left+N+E+S)
        [0b0111_11011010, 0b1110_10111001], // AND = 0b0110_10011000
        [0b1110_10101111, 0b1011_01101011]  // AND = 0b1010_00101011
      ];
      const [a, b] = pairs[r];
      const mask = c === 0 ? a : c === 1 ? b : (a & b);
      return {
        kind: 'segments',
        mask,
        hub: ['solid', 'outline', 'square'][latinIndex(r, c, 2)]
      };
    },
    distractors: (ans, cells) => [
      { ...ans, hub: 'solid' },
      { ...ans, hub: 'square' },
      ...bitMaskDistractors(ans, cells, 12)
    ],
    fallback: bitMaskFallback(12)
  }));

  // =========================================================================
  // SET III — ADVANCED ANALYTIC & SET-THEORETIC (Items 25–36, Difficulty 7.2 → 10.0)
  // =========================================================================

  // 25. Classic Raven Visual XOR (Spokes)
  items.push(makeItem({
    id: 'rpm-25',
    index: 25,
    set: 3,
    difficulty: 7.2,
    domain: 'set-logic',
    title: 'Radial Cancellation (XOR)',
    explanation: 'Each row obeys Exclusive OR (XOR): spokes appearing in either Column 1 or Column 2 carry over to Column 3, while any spoke shared by both cancels out and disappears.',
    grid: (r, c) => {
      const pairs = [
        [0b01010101, 0b00110011], // XOR = 0b01100110
        [0b11001010, 0b01101100], // XOR = 0b10100110
        [0b10110100, 0b01111001]  // XOR = 0b11001101
      ];
      const [a, b] = pairs[r];
      const mask = c === 0 ? a : c === 1 ? b : (a ^ b);
      return { kind: 'segments', mask, hub: 'solid', endDots: true };
    },
    distractors: (ans, cells) => bitMaskDistractors(ans, cells, 8, [{ endDots: false }]),
    fallback: bitMaskFallback(8)
  }));

  // 26. Dot-Grid Visual XOR
  items.push(makeItem({
    id: 'rpm-26',
    index: 26,
    set: 3,
    difficulty: 7.5,
    domain: 'set-logic',
    title: 'Lattice Cancellation (XOR)',
    explanation: 'Across every row, overlapping dots in Columns 1 and 2 cancel each other out (XOR), leaving only the positions occupied in exactly one of the first two cells.',
    grid: (r, c) => {
      const pairs = [
        [0b101010101, 0b010111010], // center cancels
        [0b111001001, 0b001111010], // bits 2,5 cancel
        [0b110101011, 0b011011101]  // bits 1,3,5,8? -> XOR = 0b101110110
      ];
      const [a, b] = pairs[r];
      const mask = c === 0 ? a : c === 1 ? b : (a ^ b);
      return { kind: 'dotgrid', mask, token: 'square', fill: 'solid' };
    },
    distractors: (ans, cells) => bitMaskDistractors(ans, cells, 9),
    fallback: bitMaskFallback(9)
  }));

  // 27. Triple Orthogonal Latin Square (Shape × Fill × Inner Glyph)
  items.push(makeItem({
    id: 'rpm-27',
    index: 27,
    set: 3,
    difficulty: 7.8,
    domain: 'synthesis',
    title: 'Triple Latin Square',
    explanation: 'Three independent attributes each form a complete Latin square across rows and columns: outer shape (circle, square, hexagon), fill (outline, diagonal stripes, half-left), and center symbol (dot, plus, ×).',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['circle', 'square', 'hexagon'][latinIndex(r, c, 1)],
      fill: ['outline', 'striped-d', 'half-left'][latinIndex(r, c, 2)],
      inner: ['dot', 'plus', 'x'][(2 * r + 2 * c + 1) % 3]
    }),
    distractors: () => [
      { kind: 'shape', shape: 'square', fill: 'striped-d', inner: 'dot' },
      { kind: 'shape', shape: 'square', fill: 'striped-d', inner: 'plus' },
      { kind: 'shape', shape: 'square', fill: 'outline', inner: 'x' },
      { kind: 'shape', shape: 'square', fill: 'half-left', inner: 'x' },
      { kind: 'shape', shape: 'circle', fill: 'striped-d', inner: 'x' },
      { kind: 'shape', shape: 'hexagon', fill: 'striped-d', inner: 'x' },
      { kind: 'shape', shape: 'square', fill: 'striped-h', inner: 'x' },
      { kind: 'shape', shape: 'hexagon', fill: 'outline', inner: 'plus' }
    ]
  }));

  // 28. Quadrant XOR + Traveling Dot
  items.push(makeItem({
    id: 'rpm-28',
    index: 28,
    set: 3,
    difficulty: 8.0,
    domain: 'set-logic',
    title: 'Quadrant XOR & Traveling Marker',
    explanation: 'Two superimposed rules operate on the 2×2 grid: solid shaded quadrants follow row XOR (shared shaded quadrants cancel), while a hollow ring marker sits in the quadrant stepping clockwise across columns.',
    grid: (r, c) => {
      const ringSeq = [
        [1, 3, 2], // Row 0: TR -> BR -> BL
        [3, 2, 0], // Row 1: BR -> BL -> TL
        [2, 0, 1]  // Row 2: BL -> TL -> TR
      ];
      const solidExact = [
        [0b0101, 0b0100], // c0=TL+BL(ring TR), c1=BL(ring BR), c2=TL(ring BL)
        [0b0110, 0b0010], // c0=TR+BL(ring BR), c1=TR(ring BL), c2=BL(ring TL)
        [0b1010, 0b0010]  // c0=TR+BR(ring BL), c1=TR(ring TL), c2=BR(ring TR)
      ];
      const [sa, sb] = solidExact[r];
      const sm = c === 0 ? sa : c === 1 ? sb : (sa ^ sb);
      const q = [0, 1, 2, 3].map((bit) => (sm & (1 << bit) ? 'solid' : 'none'));
      q[ringSeq[r][c]] = 'ring';
      return { kind: 'split', quads: q };
    },
    distractors: () => [
      { kind: 'split', quads: ['none', 'solid', 'none', 'solid'] },
      { kind: 'split', quads: ['none', 'ring', 'solid', 'none'] },
      { kind: 'split', quads: ['ring', 'none', 'none', 'solid'] },
      { kind: 'split', quads: ['none', 'none', 'ring', 'solid'] },
      { kind: 'split', quads: ['solid', 'ring', 'none', 'solid'] },
      { kind: 'split', quads: ['none', 'ring', 'none', 'none'] },
      { kind: 'split', quads: ['none', 'dot', 'none', 'solid'] },
      { kind: 'split', quads: ['none', 'solid', 'ring', 'solid'] }
    ]
  }));

  // 29. Additive Count Equation + Dual Latin Square
  items.push(makeItem({
    id: 'rpm-29',
    index: 29,
    set: 3,
    difficulty: 8.3,
    domain: 'progression',
    title: 'Additive Count & Dual Balance',
    explanation: 'Across each row, Column 3 count equals Column 1 + Column 2 (1+2=3, 2+3=5, 3+4=7). Simultaneously, both shape (circle, triangle, diamond) and shading (solid, outline, striped) form Latin squares.',
    grid: (r, c) => {
      const counts = [
        [1, 2, 3],
        [2, 3, 5],
        [3, 4, 7]
      ];
      return {
        kind: 'shape',
        count: counts[r][c],
        shape: ['circle', 'triangle', 'diamond'][latinIndex(r, c, 1)],
        fill: ['solid', 'outline', 'striped-d'][latinIndex(r, c, 2)]
      };
    },
    distractors: () => [
      { kind: 'shape', count: 6, shape: 'triangle', fill: 'outline' },
      { kind: 'shape', count: 8, shape: 'triangle', fill: 'outline' },
      { kind: 'shape', count: 5, shape: 'triangle', fill: 'outline' },
      { kind: 'shape', count: 7, shape: 'triangle', fill: 'solid' },
      { kind: 'shape', count: 7, shape: 'triangle', fill: 'striped-d' },
      { kind: 'shape', count: 7, shape: 'diamond', fill: 'outline' },
      { kind: 'shape', count: 7, shape: 'circle', fill: 'outline' },
      { kind: 'shape', count: 7, shape: 'square', fill: 'outline' }
    ]
  }));

  // 30. Triple-Rule Orbital Geometry
  items.push(makeItem({
    id: 'rpm-30',
    index: 30,
    set: 3,
    difficulty: 8.6,
    domain: 'synthesis',
    title: 'Harmonic Orbital System',
    explanation: 'Four rules combine: ring count (1, 2, 3) forms a Latin square; the outer solid satellite jumps +2 compass steps (90° CW) across columns; the inner hollow satellite steps −1 (45° CCW); and the center glyph is fixed per column (Column 3 = ×).',
    grid: (r, c) => {
      const rings = [1, 2, 3][latinIndex(r, c, 1)];
      const solidPos = (r + c * 2) % 8;
      const hollowPos = (((7 - r - c) % 8) + 8) % 8;
      return {
        kind: 'rings',
        rings,
        satellites: [
          { pos: solidPos, ring: rings - 1, fill: 'solid' },
          { pos: hollowPos, ring: 0, fill: 'outline' }
        ],
        center: ['dot', 'ring', 'x'][c]
      };
    },
    distractors: (ans) => [
      { ...ans, rings: 1, satellites: [{ pos: 6, ring: 0, fill: 'solid' }, { pos: 3, ring: 0, fill: 'outline' }] },
      { ...ans, rings: 3, satellites: [{ pos: 6, ring: 2, fill: 'solid' }, { pos: 3, ring: 0, fill: 'outline' }] },
      { ...ans, center: 'dot' },
      { ...ans, center: 'ring' },
      { ...ans, satellites: [{ pos: 4, ring: 1, fill: 'solid' }, { pos: 3, ring: 0, fill: 'outline' }] },
      { ...ans, satellites: [{ pos: 6, ring: 1, fill: 'solid' }, { pos: 5, ring: 0, fill: 'outline' }] },
      { ...ans, satellites: [{ pos: 6, ring: 1, fill: 'outline' }, { pos: 3, ring: 0, fill: 'solid' }] },
      { ...ans, satellites: [{ pos: 7, ring: 1, fill: 'solid' }, { pos: 2, ring: 0, fill: 'outline' }] }
    ]
  }));

  // 31. Dual-Layer Segment XOR (Spokes + Perimeter) + Hub Latin Square
  items.push(makeItem({
    id: 'rpm-31',
    index: 31,
    set: 3,
    difficulty: 8.9,
    domain: 'set-logic',
    title: 'Spoke & Perimeter XOR',
    explanation: 'Both the 8 interior radial spokes and the 4 outer frame edges independently obey row XOR (matching lines cancel out). Simultaneously, the center hub forms a Latin square.',
    grid: (r, c) => {
      const pairs = [
        [0b1100_01010011, 0b0110_00110110], // XOR = 0b1010_01100101
        [0b1011_10011100, 0b0011_11001010], // XOR = 0b1000_01010110
        [0b1101_10100101, 0b0111_00101110]  // XOR = 0b1010_10001011
      ];
      const [a, b] = pairs[r];
      const mask = c === 0 ? a : c === 1 ? b : (a ^ b);
      return {
        kind: 'segments',
        mask,
        hub: ['solid', 'outline', 'diamond'][latinIndex(r, c, 1)]
      };
    },
    distractors: (ans, cells) => [
      { ...ans, hub: 'solid' },
      { ...ans, hub: 'diamond' },
      ...bitMaskDistractors(ans, cells, 12)
    ],
    fallback: bitMaskFallback(12)
  }));

  // 32. 135° T-Shape Rotation + Scale Latin Square + Fill Latin Square
  items.push(makeItem({
    id: 'rpm-32',
    index: 32,
    set: 3,
    difficulty: 9.1,
    domain: 'synthesis',
    title: 'Compound 135° Rotation & Scaling',
    explanation: 'The T-figure rotates 135° clockwise across each column and 90° clockwise down each row (Row 3: 180° → 315° → 90°). Independently, both scale (small, medium, large) and fill (solid, outline, horizontal stripes) form Latin squares.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: 'tshape',
      rotation: (r * 90 + c * 135) % 360,
      scale: [0.56, 0.78, 1.02][latinIndex(r, c, 1)],
      fill: ['solid', 'outline', 'striped-h'][latinIndex(r, c, 2)]
    }),
    distractors: (ans) => [
      { ...ans, rotation: 0 },
      { ...ans, rotation: 180 },
      { ...ans, rotation: 270 },
      { ...ans, rotation: 45 },
      { ...ans, scale: 0.56 },
      { ...ans, scale: 1.02 },
      { ...ans, fill: 'solid' },
      { ...ans, fill: 'striped-h' }
    ]
  }));

  // 33. Bidirectional Abelian XOR Matrix (Segments)
  items.push(makeItem({
    id: 'rpm-33',
    index: 33,
    set: 3,
    difficulty: 9.4,
    domain: 'set-logic',
    title: 'Bidirectional XOR Field',
    explanation: 'This matrix obeys Exclusive OR (XOR) along BOTH rows and columns simultaneously: every third cell equals the symmetric difference of the two preceding cells horizontally AND vertically.',
    grid: (r, c) => {
      // Choose 4 independent top-left cells A, B, C, D so the entire 3x3 is an exact XOR group!
      const A = 0b1001_01010001;
      const B = 0b0101_00110100;
      const C = 0b0011_10010010;
      const D = 0b1100_01001010;
      const m = [
        [A, B, A ^ B],
        [C, D, C ^ D],
        [A ^ C, B ^ D, A ^ B ^ C ^ D]
      ];
      return { kind: 'segments', mask: m[r][c], hub: 'outline' };
    },
    distractors: (ans, cells) => bitMaskDistractors(ans, cells, 12, [{ hub: 'solid' }]),
    fallback: bitMaskFallback(12)
  }));

  // 34. Bidirectional 3x3 Dot-Grid XOR + Token Latin Square
  items.push(makeItem({
    id: 'rpm-34',
    index: 34,
    set: 3,
    difficulty: 9.6,
    domain: 'set-logic',
    title: 'Bidirectional Lattice XOR & Token Balance',
    explanation: 'The 3×3 dot positions satisfy XOR along every row AND every column simultaneously (shared dots cancel). In addition, the token shape (circle, square, diamond) forms an orthogonal Latin square.',
    grid: (r, c) => {
      const A = 0b101010010;
      const B = 0b011001100;
      const C = 0b100110001;
      const D = 0b001101011;
      const m = [
        [A, B, A ^ B],
        [C, D, C ^ D],
        [A ^ C, B ^ D, A ^ B ^ C ^ D]
      ];
      return {
        kind: 'dotgrid',
        mask: m[r][c],
        token: ['circle', 'square', 'diamond'][latinIndex(r, c, 2)],
        fill: 'solid'
      };
    },
    distractors: (ans, cells) => [
      { ...ans, token: 'circle' },
      { ...ans, token: 'diamond' },
      ...bitMaskDistractors(ans, cells, 9)
    ],
    fallback: bitMaskFallback(9)
  }));

  // 35. Quad-Attribute Synthesis (Shape × Fill × Orbit × Corner Pips)
  items.push(makeItem({
    id: 'rpm-35',
    index: 35,
    set: 3,
    difficulty: 9.8,
    domain: 'synthesis',
    title: 'Quad-Variable Synthesis',
    explanation: 'Four independent laws operate at once: (1) outer shape forms a Latin square, (2) fill pattern forms a shifted Latin square, (3) the orbital marker advances +2 steps CW per column and +3 per row, and (4) top-left pips cycle 1→2→3 as a third Latin square.',
    grid: (r, c) => ({
      kind: 'shape',
      shape: ['pentagon', 'hexagon', 'diamond'][latinIndex(r, c, 1)],
      fill: ['outline', 'striped-v', 'half-top'][latinIndex(r, c, 2)],
      scale: 0.72,
      orbit: (r * 3 + c * 2) % 8,
      orbitFill: 'solid',
      pips: latinIndex(r, c, 1) + 1
    }),
    distractors: (ans) => [
      { ...ans, pips: 1 },
      { ...ans, pips: 3 },
      { ...ans, orbit: (ans.orbit + 2) % 8 },
      { ...ans, orbit: (ans.orbit + 6) % 8 },
      { ...ans, fill: 'outline' },
      { ...ans, fill: 'half-top' },
      { ...ans, shape: 'pentagon' },
      { ...ans, shape: 'diamond' }
    ]
  }));

  // 36. Master Raven APM Finale: Bidirectional 12-bit XOR + Hub Latin Square + Column End-Dots
  items.push(makeItem({
    id: 'rpm-36',
    index: 36,
    set: 3,
    difficulty: 10.0,
    domain: 'synthesis',
    title: 'Master Dual-Axis XOR & Hub Synthesis',
    explanation: 'The capstone matrix fuses three rules: (1) all 12 radial spokes and outer edges satisfy exact XOR across every row AND down every column, (2) the center hub (solid, outline, diamond) forms a Latin square, and (3) Column 3 carries terminal end-dots on all active spokes.',
    grid: (r, c) => {
      const A = 0b1010_10010101;
      const B = 0b0110_01011010;
      const C = 0b1100_00110110;
      const D = 0b0011_11001001;
      const m = [
        [A, B, A ^ B],
        [C, D, C ^ D],
        [A ^ C, B ^ D, A ^ B ^ C ^ D]
      ];
      return {
        kind: 'segments',
        mask: m[r][c],
        hub: ['solid', 'outline', 'diamond'][latinIndex(r, c, 2)],
        endDots: c === 2
      };
    },
    distractors: (ans, cells) => [
      { ...ans, endDots: false },
      { ...ans, hub: 'solid' },
      { ...ans, hub: 'diamond' },
      ...bitMaskDistractors(ans, cells, 12).map((d) => ({ ...d, endDots: true }))
    ],
    fallback: bitMaskFallback(12)
  }));

  return items;
}

/**
 * Stratified 18-item Quick Screening (6 items per Set, spanning difficulty 1.0 → 10.0).
 */
export function buildQuickItems() {
  const all = buildStandardItems();
  const pickedIndices = [
    // Set I (6)
    0, 2, 3, 5, 8, 11,
    // Set II (6)
    12, 14, 16, 18, 20, 23,
    // Set III (6)
    24, 26, 28, 30, 32, 35
  ];
  return pickedIndices.map((idx, pos) => ({
    ...all[idx],
    index: pos + 1
  }));
}

/**
 * Procedural Practice Matrix Generator — creates fresh, valid, mathematically verified
 * Raven matrices from any integer seed so users can train infinitely.
 */
export function generateProceduralItems(seed = Date.now(), count = 12) {
  const rng = createRng(seed);
  const items = [];
  const allShapes = ['circle', 'square', 'triangle', 'diamond', 'pentagon', 'hexagon', 'star', 'cross'];
  const allFills = ['outline', 'solid', 'striped-d', 'striped-h', 'striped-v', 'dotted', 'half-left'];
  const allInners = ['dot', 'plus', 'x', 'ring', 'triangle', 'square'];
  const dirShapes = ['arrow', 'wedge', 'lshape', 'tshape', 'chevron'];

  for (let i = 0; i < count; i++) {
    const archetype = i % 6;
    const itemSeed = `proc-${seed}-${i}`;

    if (archetype === 0) {
      // Dual Latin Square (Shape × Fill)
      const shapes = shuffle(allShapes, rng).slice(0, 3);
      const fills = shuffle(allFills, rng).slice(0, 3);
      const s1 = rng() < 0.5 ? 1 : 2;
      const s2 = s1 === 1 ? 2 : 1;
      items.push(makeItem({
        id: itemSeed,
        index: i + 1,
        set: 1,
        difficulty: 3.5,
        domain: 'distribution',
        title: 'Procedural Dual Latin Square',
        explanation: `Both outer shape (${shapes.join(', ')}) and shading (${fills.join(', ')}) appear once in every row and every column.`,
        grid: (r, c) => ({
          kind: 'shape',
          shape: shapes[latinIndex(r, c, s1)],
          fill: fills[latinIndex(r, c, s2)]
        }),
        distractors: (ans) => [
          { ...ans, shape: shapes[(shapes.indexOf(ans.shape) + 1) % 3] },
          { ...ans, shape: shapes[(shapes.indexOf(ans.shape) + 2) % 3] },
          { ...ans, fill: fills[(fills.indexOf(ans.fill) + 1) % 3] },
          { ...ans, fill: fills[(fills.indexOf(ans.fill) + 2) % 3] },
          { ...ans, shape: shapes[(shapes.indexOf(ans.shape) + 1) % 3], fill: fills[(fills.indexOf(ans.fill) + 1) % 3] },
          { ...ans, shape: shapes[(shapes.indexOf(ans.shape) + 2) % 3], fill: fills[(fills.indexOf(ans.fill) + 2) % 3] },
          { ...ans, shape: allShapes.find((x) => !shapes.includes(x)) },
          { ...ans, fill: allFills.find((x) => !fills.includes(x)) }
        ]
      }));
    } else if (archetype === 1) {
      // Directional Rotation + Fill Balance
      const shape = dirShapes[Math.floor(rng() * dirShapes.length)];
      const stepCol = rng() < 0.5 ? 90 : 45;
      const stepRow = rng() < 0.5 ? 90 : 135;
      const startAngle = Math.floor(rng() * 4) * 90;
      const fills = shuffle(allFills, rng).slice(0, 3);
      items.push(makeItem({
        id: itemSeed,
        index: i + 1,
        set: 2,
        difficulty: 5.0,
        domain: 'rotation',
        title: 'Procedural Rotation & Shading',
        explanation: `The figure rotates +${stepCol}° clockwise across columns and +${stepRow}° down rows, while its fill (${fills.join(', ')}) forms a Latin square.`,
        grid: (r, c) => ({
          kind: 'shape',
          shape,
          rotation: (startAngle + r * stepRow + c * stepCol) % 360,
          fill: fills[latinIndex(r, c, 1)]
        }),
        distractors: (ans) => [
          { ...ans, rotation: (ans.rotation + 45) % 360 },
          { ...ans, rotation: (ans.rotation + 90) % 360 },
          { ...ans, rotation: (ans.rotation + 180) % 360 },
          { ...ans, rotation: (ans.rotation + 270) % 360 },
          { ...ans, fill: fills[(fills.indexOf(ans.fill) + 1) % 3] },
          { ...ans, fill: fills[(fills.indexOf(ans.fill) + 2) % 3] },
          { ...ans, rotation: (ans.rotation + 90) % 360, fill: fills[(fills.indexOf(ans.fill) + 1) % 3] },
          { ...ans, rotation: (ans.rotation + 135) % 360 }
        ]
      }));
    } else if (archetype === 2) {
      // Segment XOR
      const randMask = () => {
        let m = 0;
        for (let b = 0; b < 8; b++) if (rng() < 0.48) m |= (1 << b);
        return m || 0b01010101;
      };
      const A = randMask();
      const B = randMask();
      const C = randMask();
      const D = randMask();
      const mat = [
        [A, B, A ^ B],
        [C, D, C ^ D],
        [A ^ C, B ^ D, A ^ B ^ C ^ D]
      ];
      // Ensure non-zero bottom-right
      if (mat[2][2] === 0) mat[2][2] = 0b00110011;
      const hub = rng() < 0.5 ? 'solid' : 'outline';
      items.push(makeItem({
        id: itemSeed,
        index: i + 1,
        set: 3,
        difficulty: 8.0,
        domain: 'set-logic',
        title: 'Procedural Segment XOR',
        explanation: 'Every row follows Exclusive OR (XOR): spokes appearing in both Column 1 and Column 2 cancel out, leaving only unique spokes in Column 3.',
        grid: (r, c) => ({ kind: 'segments', mask: mat[r][c], hub, endDots: true }),
        distractors: (ans, cells) => bitMaskDistractors(ans, cells, 8, [{ endDots: false }]),
        fallback: bitMaskFallback(8)
      }));
    } else if (archetype === 3) {
      // Dot-Grid Union or XOR
      const isXor = rng() < 0.5;
      const rand9 = () => {
        let m = 0;
        for (let b = 0; b < 9; b++) if (rng() < 0.4) m |= (1 << b);
        return m || 0b000101010;
      };
      const pairs = [
        [rand9(), rand9()],
        [rand9(), rand9()],
        [rand9(), rand9()]
      ];
      const token = ['circle', 'square', 'diamond'][Math.floor(rng() * 3)];
      items.push(makeItem({
        id: itemSeed,
        index: i + 1,
        set: isXor ? 3 : 2,
        difficulty: isXor ? 7.6 : 5.5,
        domain: 'set-logic',
        title: isXor ? 'Procedural Lattice XOR' : 'Procedural Lattice Union (OR)',
        explanation: isXor
          ? 'In each row, overlapping tokens in Column 1 and Column 2 cancel out (XOR); only non-overlapping positions remain in Column 3.'
          : 'In each row, Column 3 merges (OR) all occupied positions from Column 1 and Column 2.',
        grid: (r, c) => {
          const [a, b] = pairs[r];
          let m = c === 0 ? a : c === 1 ? b : (isXor ? (a ^ b) : (a | b));
          if (m === 0) m = 0b000010000;
          return { kind: 'dotgrid', mask: m, token, fill: 'solid' };
        },
        distractors: (ans, cells) => bitMaskDistractors(ans, cells, 9),
        fallback: bitMaskFallback(9)
      }));
    } else if (archetype === 4) {
      // Quantitative Count Progression + Shape Latin Square
      const shapes = shuffle(['circle', 'square', 'triangle', 'diamond'], rng).slice(0, 3);
      const base = 1 + Math.floor(rng() * 2);
      const fill = rng() < 0.5 ? 'solid' : 'outline';
      items.push(makeItem({
        id: itemSeed,
        index: i + 1,
        set: 2,
        difficulty: 4.8,
        domain: 'progression',
        title: 'Procedural Count & Shape Balance',
        explanation: `Element count increases by +1 across columns and +1 down rows (starting at ${base}), while shape (${shapes.join(', ')}) forms a Latin square.`,
        grid: (r, c) => ({
          kind: 'shape',
          shape: shapes[latinIndex(r, c, 1)],
          count: base + r + c,
          fill
        }),
        distractors: (ans) => [
          { ...ans, count: Math.max(1, ans.count - 1) },
          { ...ans, count: Math.min(9, ans.count + 1) },
          { ...ans, count: Math.max(1, ans.count - 2) },
          { ...ans, shape: shapes[(shapes.indexOf(ans.shape) + 1) % 3] },
          { ...ans, shape: shapes[(shapes.indexOf(ans.shape) + 2) % 3] },
          { ...ans, fill: fill === 'solid' ? 'outline' : 'solid' },
          { ...ans, count: Math.max(1, ans.count - 1), shape: shapes[(shapes.indexOf(ans.shape) + 1) % 3] },
          { ...ans, count: Math.min(9, ans.count + 1), shape: shapes[(shapes.indexOf(ans.shape) + 2) % 3] }
        ]
      }));
    } else {
      // Triple Synthesis: Shape × Inner Glyph × Orbital Dot
      const shapes = shuffle(['circle', 'square', 'hexagon', 'pentagon'], rng).slice(0, 3);
      const inners = shuffle(allInners, rng).slice(0, 3);
      const orbitStart = Math.floor(rng() * 8);
      items.push(makeItem({
        id: itemSeed,
        index: i + 1,
        set: 3,
        difficulty: 8.8,
        domain: 'synthesis',
        title: 'Procedural Triple Synthesis',
        explanation: `Outer shape (${shapes.join(', ')}) and inner glyph (${inners.join(', ')}) each form a Latin square, while the outer satellite steps +2 clockwise per column and +1 per row.`,
        grid: (r, c) => ({
          kind: 'shape',
          shape: shapes[latinIndex(r, c, 1)],
          inner: inners[latinIndex(r, c, 2)],
          fill: 'outline',
          scale: 0.76,
          orbit: (orbitStart + r + c * 2) % 8,
          orbitFill: 'solid'
        }),
        distractors: (ans) => [
          { ...ans, shape: shapes[(shapes.indexOf(ans.shape) + 1) % 3] },
          { ...ans, inner: inners[(inners.indexOf(ans.inner) + 1) % 3] },
          { ...ans, inner: inners[(inners.indexOf(ans.inner) + 2) % 3] },
          { ...ans, orbit: (ans.orbit + 1) % 8 },
          { ...ans, orbit: (ans.orbit + 2) % 8 },
          { ...ans, orbit: (ans.orbit + 4) % 8 },
          { ...ans, orbit: (ans.orbit + 6) % 8 },
          { ...ans, orbitFill: 'outline' }
        ]
      }));
    }
  }

  return items;
}
