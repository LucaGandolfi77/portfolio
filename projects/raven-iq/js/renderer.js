/**
 * Raven's Progressive Matrices — Pure Vector SVG Cell Renderer
 *
 * Renders crisp, high-contrast, colorblind-safe geometric matrix cells.
 * Every visual feature is driven by a plain JSON cell specification so
 * canonical serialization guarantees zero duplicate answer choices.
 *
 * Supported cell kinds:
 *  - 'shape'     : Primary geometric figure(s) with fill, scale, rotation, count, inner glyph, orbit dot
 *  - 'segments'  : Classic APM geometric line/spoke graph (12-bit edges + spokes + optional center glyph)
 *  - 'dotgrid'   : 3x3 matrix of geometric tokens (circle/square/diamond/plus) driven by a 9-bit mask
 *  - 'rings'     : Concentric rings (1..3) with compass orbital markers (0..7) and center glyph
 *  - 'split'     : 2x2 quadrant composition with distinct per-quadrant fills/glyphs
 */

let uidCounter = 0;

function nextUid(prefix) {
  uidCounter = (uidCounter + 1) % 1000000;
  return `${prefix}-${uidCounter}`;
}

/**
 * Canonical string key for structural equality checking.
 * Guarantees two options are never visually identical.
 */
export function canonicalCellKey(cell) {
  if (!cell || typeof cell !== 'object') return 'null';
  const norm = {};
  for (const key of Object.keys(cell).sort()) {
    const val = cell[key];
    if (val === undefined || val === null || val === false) continue;
    if (key === 'rotation' && typeof val === 'number') {
      const mod = ((val % 360) + 360) % 360;
      // Normalize rotational symmetry for symmetric shapes
      if (cell.kind === 'shape') {
        const s = cell.shape;
        if (s === 'circle') { norm[key] = 0; continue; }
        if (s === 'square' || s === 'cross' || s === 'diamond') { norm[key] = mod % 90; continue; }
        if (s === 'hexagon') { norm[key] = mod % 60; continue; }
        if (s === 'bar') { norm[key] = mod % 180; continue; }
      }
      norm[key] = mod;
    } else if (Array.isArray(val)) {
      norm[key] = val.map((v) => (typeof v === 'object' && v !== null ? canonicalCellKey(v) : v));
    } else {
      norm[key] = val;
    }
  }
  return JSON.stringify(norm);
}

function shapePath(shape, r) {
  switch (shape) {
    case 'circle':
      return `<circle cx="0" cy="0" r="${r.toFixed(2)}"/>`;
    case 'square': {
      const s = r * 1.66;
      const h = s / 2;
      return `<rect x="${(-h).toFixed(2)}" y="${(-h).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" rx="${(r * 0.08).toFixed(2)}"/>`;
    }
    case 'diamond': {
      const d = r * 1.12;
      return `<polygon points="0,${(-d).toFixed(2)} ${d.toFixed(2)},0 0,${d.toFixed(2)} ${(-d).toFixed(2)},0"/>`;
    }
    case 'triangle': {
      const h = r * 1.12;
      const w = r * 1.06;
      return `<polygon points="0,${(-h).toFixed(2)} ${w.toFixed(2)},${(h * 0.82).toFixed(2)} ${(-w).toFixed(2)},${(h * 0.82).toFixed(2)}"/>`;
    }
    case 'pentagon': {
      const pts = [];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        pts.push(`${(Math.cos(a) * r * 1.06).toFixed(2)},${(Math.sin(a) * r * 1.06).toFixed(2)}`);
      }
      return `<polygon points="${pts.join(' ')}"/>`;
    }
    case 'hexagon': {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 6;
        pts.push(`${(Math.cos(a) * r * 1.05).toFixed(2)},${(Math.sin(a) * r * 1.05).toFixed(2)}`);
      }
      return `<polygon points="${pts.join(' ')}"/>`;
    }
    case 'star': {
      const pts = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? r * 1.12 : r * 0.48;
        pts.push(`${(Math.cos(a) * rad).toFixed(2)},${(Math.sin(a) * rad).toFixed(2)}`);
      }
      return `<polygon points="${pts.join(' ')}"/>`;
    }
    case 'cross': {
      const a = r * 0.36;
      const b = r * 1.04;
      return `<polygon points="${-a},${-b} ${a},${-b} ${a},${-a} ${b},${-a} ${b},${a} ${a},${a} ${a},${b} ${-a},${b} ${-a},${a} ${-b},${a} ${-b},${-a} ${-a},${-a}"/>`;
    }
    case 'arrow': {
      const h = r * 1.08;
      const w = r * 0.85;
      const t = r * 0.32;
      return `<polygon points="0,${(-h).toFixed(2)} ${w.toFixed(2)},${(-h * 0.05).toFixed(2)} ${t.toFixed(2)},${(-h * 0.05).toFixed(2)} ${t.toFixed(2)},${h.toFixed(2)} ${(-t).toFixed(2)},${h.toFixed(2)} ${(-t).toFixed(2)},${(-h * 0.05).toFixed(2)} ${(-w).toFixed(2)},${(-h * 0.05).toFixed(2)}"/>`;
    }
    case 'lshape': {
      const b = r * 0.96;
      const t = r * 0.42;
      return `<polygon points="${-b},${-b} ${-b + t * 1.55},${-b} ${-b + t * 1.55},${b - t * 1.55} ${b},${b - t * 1.55} ${b},${b} ${-b},${b}"/>`;
    }
    case 'tshape': {
      const b = r * 0.96;
      const t = r * 0.34;
      const top = r * 0.56;
      return `<polygon points="${-b},${-b} ${b},${-b} ${b},${-b + top} ${t},${-b + top} ${t},${b} ${-t},${b} ${-t},${-b + top} ${-b},${-b + top}"/>`;
    }
    case 'wedge': {
      // Three-quarter Pac-Man / notched disc clearly showing orientation
      const R = r * 1.04;
      const a1 = -Math.PI / 4;
      const a2 = Math.PI / 4;
      const x1 = (Math.cos(a1) * R).toFixed(2);
      const y1 = (Math.sin(a1) * R).toFixed(2);
      const x2 = (Math.cos(a2) * R).toFixed(2);
      const y2 = (Math.sin(a2) * R).toFixed(2);
      return `<path d="M 0 0 L ${x1} ${y1} A ${R.toFixed(2)} ${R.toFixed(2)} 0 1 0 ${x2} ${y2} Z"/>`;
    }
    case 'chevron': {
      const b = r * 1.02;
      const m = r * 0.25;
      return `<polygon points="0,${(-b).toFixed(2)} ${b.toFixed(2)},${(b * 0.55).toFixed(2)} ${(b * 0.55).toFixed(2)},${(b * 0.95).toFixed(2)} 0,${m.toFixed(2)} ${(-b * 0.55).toFixed(2)},${(b * 0.95).toFixed(2)} ${(-b).toFixed(2)},${(b * 0.55).toFixed(2)}"/>`;
    }
    case 'bar': {
      const w = r * 0.42;
      const h = r * 1.08;
      return `<rect x="${(-w).toFixed(2)}" y="${(-h).toFixed(2)}" width="${(w * 2).toFixed(2)}" height="${(h * 2).toFixed(2)}" rx="${(w * 0.4).toFixed(2)}"/>`;
    }
    case 'semicircle': {
      const R = r * 1.04;
      return `<path d="M ${(-R).toFixed(2)} ${(R * 0.25).toFixed(2)} A ${R.toFixed(2)} ${R.toFixed(2)} 0 0 1 ${R.toFixed(2)} ${(R * 0.25).toFixed(2)} Z"/>`;
    }
    default:
      return `<circle cx="0" cy="0" r="${r.toFixed(2)}"/>`;
  }
}

function renderFilledShape(shape, r, fill, strokeWidth = 2.6) {
  const geom = shapePath(shape, r);
  const ink = 'var(--mx-ink)';
  const paper = 'var(--mx-paper)';
  const accent = 'var(--mx-accent)';

  if (fill === 'solid') {
    return `<g fill="${ink}" stroke="${ink}" stroke-width="${strokeWidth}" stroke-linejoin="round">${geom}</g>`;
  }
  if (fill === 'outline') {
    return `<g fill="${paper}" stroke="${ink}" stroke-width="${strokeWidth}" stroke-linejoin="round">${geom}</g>`;
  }
  if (fill === 'accent') {
    return `<g fill="${accent}" stroke="${ink}" stroke-width="${strokeWidth}" stroke-linejoin="round">${geom}</g>`;
  }

  // Pattern fills using clipped geometric lines so every SVG is self-contained
  const clipId = nextUid('cl');
  const extent = Math.ceil(r * 1.4);
  let patternInner = '';

  if (fill === 'striped-h') {
    const lines = [];
    for (let y = -extent; y <= extent; y += 6.5) {
      lines.push(`<line x1="${-extent}" y1="${y.toFixed(1)}" x2="${extent}" y2="${y.toFixed(1)}" stroke="${ink}" stroke-width="2.1"/>`);
    }
    patternInner = lines.join('');
  } else if (fill === 'striped-v') {
    const lines = [];
    for (let x = -extent; x <= extent; x += 6.5) {
      lines.push(`<line x1="${x.toFixed(1)}" y1="${-extent}" x2="${x.toFixed(1)}" y2="${extent}" stroke="${ink}" stroke-width="2.1"/>`);
    }
    patternInner = lines.join('');
  } else if (fill === 'striped-d') {
    const lines = [];
    for (let k = -extent * 2; k <= extent * 2; k += 7.5) {
      lines.push(`<line x1="${(k - extent).toFixed(1)}" y1="${-extent}" x2="${(k + extent).toFixed(1)}" y2="${extent}" stroke="${ink}" stroke-width="2.1"/>`);
    }
    patternInner = lines.join('');
  } else if (fill === 'half-left') {
    patternInner = `<rect x="${-extent}" y="${-extent}" width="${extent}" height="${extent * 2}" fill="${ink}"/>`;
  } else if (fill === 'half-top') {
    patternInner = `<rect x="${-extent}" y="${-extent}" width="${extent * 2}" height="${extent}" fill="${ink}"/>`;
  } else if (fill === 'dotted') {
    const dots = [];
    for (let y = -extent; y <= extent; y += 8) {
      for (let x = -extent; x <= extent; x += 8) {
        dots.push(`<circle cx="${x}" cy="${y}" r="1.8" fill="${ink}"/>`);
      }
    }
    patternInner = dots.join('');
  } else {
    // Fallback tinted
    return `<g fill="var(--mx-tint)" stroke="${ink}" stroke-width="${strokeWidth}" stroke-linejoin="round">${geom}</g>`;
  }

  return `
    <defs><clipPath id="${clipId}">${geom}</clipPath></defs>
    <g fill="${paper}" stroke="none">${geom}</g>
    <g clip-path="url(#${clipId})">${patternInner}</g>
    <g fill="none" stroke="${ink}" stroke-width="${strokeWidth}" stroke-linejoin="round">${geom}</g>
  `;
}

function renderInnerGlyph(glyph, r, parentFill) {
  if (!glyph || glyph === 'none') return '';
  const inv = parentFill === 'solid';
  const fg = inv ? 'var(--mx-paper)' : 'var(--mx-ink)';
  const bg = inv ? 'var(--mx-ink)' : 'var(--mx-paper)';
  const ir = r * 0.42;

  switch (glyph) {
    case 'dot':
      return `<circle cx="0" cy="0" r="${(r * 0.24).toFixed(2)}" fill="${fg}"/>`;
    case 'ring':
      return `<circle cx="0" cy="0" r="${ir.toFixed(2)}" fill="${bg}" stroke="${fg}" stroke-width="2.4"/>`;
    case 'circle':
      return `<circle cx="0" cy="0" r="${ir.toFixed(2)}" fill="${fg}"/>`;
    case 'square': {
      const s = ir * 1.55;
      return `<rect x="${(-s / 2).toFixed(2)}" y="${(-s / 2).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="${bg}" stroke="${fg}" stroke-width="2.3"/>`;
    }
    case 'square-solid': {
      const s = ir * 1.45;
      return `<rect x="${(-s / 2).toFixed(2)}" y="${(-s / 2).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="${fg}"/>`;
    }
    case 'triangle': {
      const h = ir * 1.1;
      return `<polygon points="0,${(-h).toFixed(2)} ${(ir).toFixed(2)},${(h * 0.8).toFixed(2)} ${(-ir).toFixed(2)},${(h * 0.8).toFixed(2)}" fill="${bg}" stroke="${fg}" stroke-width="2.2"/>`;
    }
    case 'diamond':
      return `<polygon points="0,${(-ir * 1.15).toFixed(2)} ${(ir * 1.15).toFixed(2)},0 0,${(ir * 1.15).toFixed(2)} ${(-ir * 1.15).toFixed(2)},0" fill="${fg}"/>`;
    case 'plus':
      return `<g stroke="${fg}" stroke-width="2.8" stroke-linecap="round"><line x1="${(-ir).toFixed(2)}" y1="0" x2="${ir.toFixed(2)}" y2="0"/><line x1="0" y1="${(-ir).toFixed(2)}" x2="0" y2="${ir.toFixed(2)}"/></g>`;
    case 'x': {
      const d = ir * 0.78;
      return `<g stroke="${fg}" stroke-width="2.8" stroke-linecap="round"><line x1="${(-d).toFixed(2)}" y1="${(-d).toFixed(2)}" x2="${d.toFixed(2)}" y2="${d.toFixed(2)}"/><line x1="${d.toFixed(2)}" y1="${(-d).toFixed(2)}" x2="${(-d).toFixed(2)}" y2="${d.toFixed(2)}"/></g>`;
    }
    default:
      return '';
  }
}

function layoutPositions(count) {
  switch (count) {
    case 1: return [[50, 50]];
    case 2: return [[32, 50], [68, 50]];
    case 3: return [[50, 29], [30, 66], [70, 66]];
    case 4: return [[32, 32], [68, 32], [32, 68], [68, 68]];
    case 5: return [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]];
    case 6: return [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]];
    case 7: return [[26, 24], [50, 24], [74, 24], [38, 50], [62, 50], [38, 76], [62, 76]];
    case 8: return [[25, 25], [50, 25], [75, 25], [25, 50], [75, 50], [25, 75], [50, 75], [75, 75]];
    case 9: return [
      [25, 25], [50, 25], [75, 25],
      [25, 50], [50, 50], [75, 50],
      [25, 75], [50, 75], [75, 75]
    ];
    default: return [[50, 50]];
  }
}

function renderShapeCell(cell) {
  const count = cell.count || 1;
  const scale = cell.scale || 1;
  const rot = cell.rotation || 0;
  const fill = cell.fill || 'outline';
  const baseRadius = count === 1 ? 29 : count === 2 ? 15.5 : count <= 4 ? 13 : count <= 6 ? 10.5 : 8.5;
  const r = baseRadius * scale;
  const strokeW = count === 1 ? 2.7 : count <= 4 ? 2.2 : 1.8;

  const positions = cell.positions || layoutPositions(count);
  const items = positions.map(([cx, cy]) => {
    const body = renderFilledShape(cell.shape || 'circle', r, fill, strokeW);
    const inner = count === 1 ? renderInnerGlyph(cell.inner, r, fill) : '';
    return `<g transform="translate(${cx},${cy}) rotate(${rot})">${body}${inner}</g>`;
  });

  // Optional outer frame
  let frame = '';
  if (cell.frame === 'square') {
    frame = `<rect x="11" y="11" width="78" height="78" fill="none" stroke="var(--mx-ink)" stroke-width="2.2" stroke-dasharray="${cell.frameDash ? '6 4' : ''}"/>`;
  } else if (cell.frame === 'circle') {
    frame = `<circle cx="50" cy="50" r="40" fill="none" stroke="var(--mx-ink)" stroke-width="2.2" stroke-dasharray="${cell.frameDash ? '6 4' : ''}"/>`;
  } else if (cell.frame === 'diamond') {
    frame = `<polygon points="50,9 91,50 50,91 9,50" fill="none" stroke="var(--mx-ink)" stroke-width="2.2"/>`;
  }

  // Optional corner/orbit marker
  let orbit = '';
  if (typeof cell.orbit === 'number') {
    const a = -Math.PI / 2 + (cell.orbit * Math.PI) / 4;
    const ox = (50 + Math.cos(a) * 39).toFixed(2);
    const oy = (50 + Math.sin(a) * 39).toFixed(2);
    const orbitFill = cell.orbitFill === 'outline' ? 'var(--mx-paper)' : 'var(--mx-ink)';
    orbit = `<circle cx="${ox}" cy="${oy}" r="4.8" fill="${orbitFill}" stroke="var(--mx-ink)" stroke-width="2.1"/>`;
  }

  // Optional corner counter dots (1..3 small pips at top-left)
  let pips = '';
  if (typeof cell.pips === 'number' && cell.pips > 0) {
    const arr = [];
    for (let i = 0; i < cell.pips; i++) {
      arr.push(`<circle cx="${16 + i * 10}" cy="15" r="3.2" fill="var(--mx-ink)"/>`);
    }
    pips = arr.join('');
  }

  return `${frame}${items.join('')}${orbit}${pips}`;
}

/**
 * 12-bit segment graph on a 3x3 anchor lattice:
 * Bits 0..7 : 8 spokes from center (50,50) to N, NE, E, SE, S, SW, W, NW
 * Bits 8..11: 4 outer edges: Top (NW-NE), Right (NE-SE), Bottom (SE-SW), Left (SW-NW)
 */
const SEG_POINTS = [
  [50, 16], // 0: N
  [82, 18], // 1: NE
  [84, 50], // 2: E
  [82, 82], // 3: SE
  [50, 84], // 4: S
  [18, 82], // 5: SW
  [16, 50], // 6: W
  [18, 18]  // 7: NW
];

const OUTER_EDGES = [
  [7, 1], // 8: Top
  [1, 3], // 9: Right
  [3, 5], // 10: Bottom
  [5, 7]  // 11: Left
];

function renderSegmentsCell(cell) {
  const mask = cell.mask || 0;
  const ink = 'var(--mx-ink)';
  const lines = [];

  // Subtle anchor guide dots so spatial reference is crystal clear
  if (cell.showAnchors !== false) {
    lines.push(`<circle cx="50" cy="50" r="2.2" fill="var(--mx-guide)"/>`);
    for (const [x, y] of SEG_POINTS) {
      lines.push(`<circle cx="${x}" cy="${y}" r="1.8" fill="var(--mx-guide)"/>`);
    }
  }

  for (let i = 0; i < 8; i++) {
    if (mask & (1 << i)) {
      const [x, y] = SEG_POINTS[i];
      lines.push(`<line x1="50" y1="50" x2="${x}" y2="${y}" stroke="${ink}" stroke-width="3.6" stroke-linecap="round"/>`);
      if (cell.endDots) {
        lines.push(`<circle cx="${x}" cy="${y}" r="3.8" fill="${ink}"/>`);
      }
    }
  }

  for (let j = 0; j < 4; j++) {
    if (mask & (1 << (8 + j))) {
      const [a, b] = OUTER_EDGES[j];
      const [x1, y1] = SEG_POINTS[a];
      const [x2, y2] = SEG_POINTS[b];
      lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ink}" stroke-width="3.6" stroke-linecap="round"/>`);
    }
  }

  // Optional center hub
  if (cell.hub === 'solid') {
    lines.push(`<circle cx="50" cy="50" r="6.5" fill="${ink}"/>`);
  } else if (cell.hub === 'outline') {
    lines.push(`<circle cx="50" cy="50" r="7" fill="var(--mx-paper)" stroke="${ink}" stroke-width="2.6"/>`);
  } else if (cell.hub === 'square') {
    lines.push(`<rect x="43.5" y="43.5" width="13" height="13" fill="var(--mx-paper)" stroke="${ink}" stroke-width="2.5"/>`);
  } else if (cell.hub === 'diamond') {
    lines.push(`<polygon points="50,41 59,50 50,59 41,50" fill="${ink}"/>`);
  }

  return lines.join('');
}

function renderDotGridCell(cell) {
  const mask = cell.mask || 0;
  const token = cell.token || 'circle';
  const fill = cell.fill || 'solid';
  const ink = 'var(--mx-ink)';
  const paper = 'var(--mx-paper)';
  const out = [];

  // Optional faint 3x3 grid box
  if (cell.showGrid !== false) {
    out.push(`<rect x="14" y="14" width="72" height="72" rx="4" fill="none" stroke="var(--mx-guide)" stroke-width="1.3"/>`);
    out.push(`<line x1="38" y1="14" x2="38" y2="86" stroke="var(--mx-guide)" stroke-width="1.1"/>`);
    out.push(`<line x1="62" y1="14" x2="62" y2="86" stroke="var(--mx-guide)" stroke-width="1.1"/>`);
    out.push(`<line x1="14" y1="38" x2="86" y2="38" stroke="var(--mx-guide)" stroke-width="1.1"/>`);
    out.push(`<line x1="14" y1="62" x2="86" y2="62" stroke="var(--mx-guide)" stroke-width="1.1"/>`);
  }

  const coords = [26, 50, 74];
  for (let idx = 0; idx < 9; idx++) {
    if (!(mask & (1 << idx))) continue;
    const cx = coords[idx % 3];
    const cy = coords[Math.floor(idx / 3)];
    const f = fill === 'outline' ? paper : ink;
    if (token === 'circle') {
      out.push(`<circle cx="${cx}" cy="${cy}" r="6.8" fill="${f}" stroke="${ink}" stroke-width="2.3"/>`);
    } else if (token === 'square') {
      out.push(`<rect x="${cx - 6.2}" y="${cy - 6.2}" width="12.4" height="12.4" rx="1.4" fill="${f}" stroke="${ink}" stroke-width="2.3"/>`);
    } else if (token === 'diamond') {
      out.push(`<polygon points="${cx},${cy - 7.5} ${cx + 7.5},${cy} ${cx},${cy + 7.5} ${cx - 7.5},${cy}" fill="${f}" stroke="${ink}" stroke-width="2.1"/>`);
    } else if (token === 'plus') {
      out.push(`<g stroke="${ink}" stroke-width="2.9" stroke-linecap="round"><line x1="${cx - 6}" y1="${cy}" x2="${cx + 6}" y2="${cy}"/><line x1="${cx}" y1="${cy - 6}" x2="${cx}" y2="${cy + 6}"/></g>`);
    }
  }
  return out.join('');
}

function renderRingsCell(cell) {
  const rings = cell.rings || 1;
  const ink = 'var(--mx-ink)';
  const paper = 'var(--mx-paper)';
  const out = [];
  const radii = [16, 27, 38];

  for (let i = 0; i < rings; i++) {
    const dashed = cell.dashedRing === i ? ' stroke-dasharray="5 4"' : '';
    out.push(`<circle cx="50" cy="50" r="${radii[i]}" fill="none" stroke="${ink}" stroke-width="2.5"${dashed}/>`);
  }

  // Optional orbital satellites: array of { pos: 0..7, ring: 0..2, fill: 'solid'|'outline' }
  if (Array.isArray(cell.satellites)) {
    for (const sat of cell.satellites) {
      const a = -Math.PI / 2 + (sat.pos * Math.PI) / 4;
      const rad = radii[sat.ring ?? Math.max(0, rings - 1)];
      const x = (50 + Math.cos(a) * rad).toFixed(2);
      const y = (50 + Math.sin(a) * rad).toFixed(2);
      const f = sat.fill === 'outline' ? paper : ink;
      out.push(`<circle cx="${x}" cy="${y}" r="4.8" fill="${f}" stroke="${ink}" stroke-width="2.2"/>`);
    }
  }

  if (cell.center) {
    out.push(`<g transform="translate(50,50)">${renderInnerGlyph(cell.center, 22, 'outline')}</g>`);
  }

  return out.join('');
}

function renderSplitCell(cell) {
  // 2x2 quadrants: [TL, TR, BL, BR] where each entry is { fill: 'none'|'solid'|'striped-d'|'dot', shape? }
  const quads = cell.quads || ['none', 'none', 'none', 'none'];
  const ink = 'var(--mx-ink)';
  const paper = 'var(--mx-paper)';
  const boxes = [
    [16, 16], [50, 16],
    [16, 50], [50, 50]
  ];
  const out = [];
  out.push(`<rect x="16" y="16" width="68" height="68" fill="${paper}" stroke="${ink}" stroke-width="2.6"/>`);

  quads.forEach((q, i) => {
    const [x, y] = boxes[i];
    if (q === 'solid') {
      out.push(`<rect x="${x}" y="${y}" width="34" height="34" fill="${ink}"/>`);
    } else if (q === 'striped') {
      const cid = nextUid('qcl');
      const lines = [];
      for (let k = -34; k <= 68; k += 7) {
        lines.push(`<line x1="${x + k}" y1="${y}" x2="${x + k - 34}" y2="${y + 34}" stroke="${ink}" stroke-width="2"/>`);
      }
      out.push(`<defs><clipPath id="${cid}"><rect x="${x}" y="${y}" width="34" height="34"/></clipPath></defs><g clip-path="url(#${cid})">${lines.join('')}</g>`);
    } else if (q === 'dot') {
      out.push(`<circle cx="${x + 17}" cy="${y + 17}" r="6.5" fill="${ink}"/>`);
    } else if (q === 'ring') {
      out.push(`<circle cx="${x + 17}" cy="${y + 17}" r="7.5" fill="${paper}" stroke="${ink}" stroke-width="2.3"/>`);
    } else if (q === 'diag-tl') {
      out.push(`<polygon points="${x},${y} ${x + 34},${y} ${x},${y + 34}" fill="${ink}"/>`);
    } else if (q === 'diag-br') {
      out.push(`<polygon points="${x + 34},${y} ${x + 34},${y + 34} ${x},${y + 34}" fill="${ink}"/>`);
    }
  });

  // Crisp inner divider cross & outer border
  out.push(`<line x1="50" y1="16" x2="50" y2="84" stroke="${ink}" stroke-width="2.2"/>`);
  out.push(`<line x1="16" y1="50" x2="84" y2="50" stroke="${ink}" stroke-width="2.2"/>`);
  out.push(`<rect x="16" y="16" width="68" height="68" fill="none" stroke="${ink}" stroke-width="2.6"/>`);

  return out.join('');
}

/**
 * Render a cell spec to a standalone SVG string (viewBox 0 0 100 100).
 */
export function renderCellSVG(cell, ariaLabel = 'Matrix figure') {
  let inner = '';
  if (!cell || cell.kind === 'missing') {
    inner = `
      <rect x="8" y="8" width="84" height="84" rx="10" fill="none" stroke="var(--mx-accent)" stroke-width="2.4" stroke-dasharray="6 5" opacity="0.85"/>
      <text x="50" y="61" text-anchor="middle" font-size="34" font-weight="700" font-family="ui-sans-serif, system-ui, sans-serif" fill="var(--mx-accent)">?</text>
    `;
  } else {
    switch (cell.kind) {
      case 'shape': inner = renderShapeCell(cell); break;
      case 'segments': inner = renderSegmentsCell(cell); break;
      case 'dotgrid': inner = renderDotGridCell(cell); break;
      case 'rings': inner = renderRingsCell(cell); break;
      case 'split': inner = renderSplitCell(cell); break;
      default: inner = renderShapeCell(cell); break;
    }
  }
  return `<svg class="matrix-svg" viewBox="0 0 100 100" role="img" aria-label="${ariaLabel}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}
