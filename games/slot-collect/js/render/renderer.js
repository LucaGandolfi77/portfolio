/* Slot Collect — high-DPI layered casino cabinet & reel canvas renderer */

import { SYMBOLS, PAYLINES } from '../config.js';
import { symbolSprite } from './symbols.js';
import { Particles } from './particles.js';

const PAYLINE_COLORS = ['#ffd166', '#4de8ff', '#ff6b9d', '#52ff9e', '#a98bff'];
const SCATTER_IDX = SYMBOLS.findIndex(s => s.scatter);
const WILD_IDX = SYMBOLS.findIndex(s => s.wild);

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  if (typeof g.roundRect === 'function') { g.roundRect(x, y, w, h, r); return; }
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function reelStopAt(c, reels) {
  return 0.40 + c * (0.48 / Math.max(1, reels - 1));
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.p = new Particles();
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
    this.stars = Array.from({ length: 90 }, () => ({
      x: Math.random(), y: Math.random(), r: 0.4 + Math.random() * 1.4,
      s: 0.2 + Math.random() * 0.8, c: Math.random() > 0.7 ? '#ff6b9d' : '#4de8ff'
    }));
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(320, r.width);
    this.h = Math.max(360, r.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  layout(state) {
    const reels = state.run?.reelCount || 5;
    const leverMargin = this.w > 460 ? 34 : 16;
    const cw = Math.min(this.w - leverMargin * 2, 740);
    const availH = Math.min(this.h * 0.64, 480);
    const marqueeH = 44;
    const bottomTrim = 22;
    const padX = Math.max(24, Math.min(38, cw * 0.055));
    const cell = Math.min((cw - padX * 2) / reels, (availH - marqueeH - bottomTrim) / 3);
    const ch = marqueeH + cell * 3 + bottomTrim;
    const x = (this.w - cw) / 2 - (this.w > 520 ? 8 : 0);
    const y = Math.max(this.h * 0.14, 88);
    return {
      x, y, w: cw, h: ch, pad: padX, cell, marqueeH, bottomTrim,
      gridW: cell * reels, gridH: cell * 3,
      gx: x + (cw - cell * reels) / 2, gy: y + marqueeH
    };
  }

  cellCenter(L, reel, row) {
    return { x: L.gx + reel * L.cell + L.cell / 2, y: L.gy + row * L.cell + L.cell / 2 };
  }

  backdrop(g, t) {
    const bg = g.createLinearGradient(0, 0, 0, this.h);
    bg.addColorStop(0, '#070818');
    bg.addColorStop(0.55, '#120a2c');
    bg.addColorStop(1, '#04050d');
    g.fillStyle = bg;
    g.fillRect(0, 0, this.w, this.h);

    for (const st of this.stars) {
      const yy = ((st.y + t * st.s * 0.02) % 1) * this.h;
      g.globalAlpha = 0.22 + 0.52 * Math.abs(Math.sin(t + st.x * 10));
      g.fillStyle = st.c;
      g.beginPath(); g.arc(st.x * this.w, yy, st.r, 0, 6.283); g.fill();
    }
    g.globalAlpha = 1;

    g.strokeStyle = 'rgba(120,150,255,.045)';
    g.lineWidth = 1;
    const step = 48, off = (t * 8) % step;
    for (let x = -step + off; x < this.w + step; x += step) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, this.h); g.stroke();
    }
    for (let y = 0; y < this.h; y += step) {
      g.beginPath(); g.moveTo(0, y + off); g.lineTo(this.w, y + off); g.stroke();
    }

    const glow = g.createRadialGradient(this.w / 2, this.h * 0.36, 10, this.w / 2, this.h * 0.36, this.w * 0.62);
    glow.addColorStop(0, 'rgba(255,180,80,.10)');
    glow.addColorStop(0.45, 'rgba(120,80,255,.16)');
    glow.addColorStop(1, 'rgba(120,80,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, this.w, this.h);
  }

  lever(g, L, state, t) {
    if (this.w < 360) return;
    const baseX = L.x + L.w - 2;
    const baseY = L.y + L.h * 0.50;
    let pull = 0;
    if (state.phase === 'spinning') {
      const p = state.spinT || 0;
      if (p < 0.20) {
        pull = Math.sin((p / 0.20) * Math.PI * 0.5);
      } else if (p < 0.55) {
        const u = (p - 0.20) / 0.35;
        pull = Math.cos(u * Math.PI * 0.5) * (1 - u * 0.15) + Math.sin(u * Math.PI * 2.5) * (1 - u) * 0.14;
      }
    }
    const armLen = Math.min(68, Math.max(44, L.h * 0.24));
    const angle = -Math.PI * 0.42 + pull * Math.PI * 0.72;
    const knobX = baseX + 14 + Math.cos(angle) * armLen * 0.42;
    const knobY = baseY + Math.sin(angle) * armLen;

    g.save();
    // Chrome mounting hub
    const hub = g.createLinearGradient(baseX, baseY - 22, baseX + 18, baseY + 22);
    hub.addColorStop(0, '#ffe9a8');
    hub.addColorStop(0.5, '#8a94ad');
    hub.addColorStop(1, '#2b3145');
    g.fillStyle = hub;
    roundRect(g, baseX, baseY - 20, 16, 40, 6);
    g.fill();
    g.strokeStyle = 'rgba(255,233,168,.55)';
    g.lineWidth = 1;
    g.stroke();

    // Chrome shaft
    g.strokeStyle = '#cfd8ec';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(baseX + 10, baseY);
    g.lineTo(knobX, knobY);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.65)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(baseX + 10, baseY - 1);
    g.lineTo(knobX, knobY - 1);
    g.stroke();

    // Glossy red/gold ball handle
    const ballR = 11;
    const isIdle = state.phase === 'idle';
    if (isIdle) {
      g.shadowColor = 'rgba(255,95,109,.55)';
      g.shadowBlur = 10 + Math.sin(t * 4) * 4;
    }
    const ball = g.createRadialGradient(knobX - 3, knobY - 3, 2, knobX, knobY, ballR);
    ball.addColorStop(0, '#ffd4dc');
    ball.addColorStop(0.35, '#ff3b5c');
    ball.addColorStop(1, '#6e0b22');
    g.fillStyle = ball;
    g.beginPath(); g.arc(knobX, knobY, ballR, 0, 6.283); g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#ffd166';
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();
  }

  cabinet(g, L, t, state) {
    g.save();
    const hasWin = state.phase === 'resolving' && state.result?.lines?.length > 0;
    const isFree = (state.run?.freeSpins || 0) > 0;

    // Outer ambient cabinet glow
    g.shadowColor = hasWin ? 'rgba(255,209,102,.48)' : isFree ? 'rgba(82,255,158,.38)' : 'rgba(77,232,255,.28)';
    g.shadowBlur = hasWin ? 36 : 26;

    // Brushed metallic cabinet body
    const body = g.createLinearGradient(L.x, L.y, L.x, L.y + L.h);
    body.addColorStop(0, '#2c2358');
    body.addColorStop(0.18, '#1a153a');
    body.addColorStop(0.85, '#120e2a');
    body.addColorStop(1, '#261d4a');
    g.fillStyle = body;
    roundRect(g, L.x, L.y, L.w, L.h, 22);
    g.fill();
    g.shadowBlur = 0;

    // Gold/brass outer bezel frame
    const bezel = g.createLinearGradient(L.x, L.y, L.x + L.w, L.y + L.h);
    bezel.addColorStop(0, '#ffe9a8');
    bezel.addColorStop(0.28, '#d49b27');
    bezel.addColorStop(0.55, '#fff1be');
    bezel.addColorStop(0.82, '#b07814');
    bezel.addColorStop(1, '#ffe08a');
    g.strokeStyle = bezel;
    g.lineWidth = 3.5;
    roundRect(g, L.x + 1.5, L.y + 1.5, L.w - 3, L.h - 3, 21);
    g.stroke();

    // Inner dark metallic trim
    g.strokeStyle = 'rgba(10,12,30,.85)';
    g.lineWidth = 2;
    roundRect(g, L.x + 6, L.y + 6, L.w - 12, L.h - 12, 17);
    g.stroke();

    // Corner metallic rivets
    const rivets = [
      [L.x + 14, L.y + 14], [L.x + L.w - 14, L.y + 14],
      [L.x + 14, L.y + L.h - 14], [L.x + L.w - 14, L.y + L.h - 14]
    ];
    for (const [rx, ry] of rivets) {
      const rg = g.createRadialGradient(rx - 1, ry - 1, 0.5, rx, ry, 4);
      rg.addColorStop(0, '#fff4cc');
      rg.addColorStop(0.6, '#c89222');
      rg.addColorStop(1, '#4a3208');
      g.fillStyle = rg;
      g.beginPath(); g.arc(rx, ry, 3.6, 0, 6.283); g.fill();
    }

    // Illuminated Marquee Header
    const mqX = L.x + L.w * 0.14;
    const mqW = L.w * 0.72;
    const mqY = L.y + 7;
    const mqH = L.marqueeH - 12;
    const mqBg = g.createLinearGradient(mqX, mqY, mqX, mqY + mqH);
    mqBg.addColorStop(0, '#14082b');
    mqBg.addColorStop(0.5, '#2b1052');
    mqBg.addColorStop(1, '#120724');
    g.fillStyle = mqBg;
    roundRect(g, mqX, mqY, mqW, mqH, 11);
    g.fill();
    g.strokeStyle = hasWin ? '#ffd166' : 'rgba(255,209,102,.65)';
    g.lineWidth = 1.6;
    roundRect(g, mqX, mqY, mqW, mqH, 11);
    g.stroke();

    // Chasing marquee bulbs along top & bottom of marquee
    const bulbCount = 12;
    for (let i = 0; i < bulbCount; i++) {
      const bx = mqX + 12 + (i / (bulbCount - 1)) * (mqW - 24);
      const speed = hasWin ? 14 : 5;
      const lit = Math.sin(t * speed - i * 0.85) > 0;
      const color = i % 2 === 0 ? '#ffd166' : '#4de8ff';
      for (const by of [mqY + 3.5, mqY + mqH - 3.5]) {
        g.fillStyle = lit ? color : 'rgba(255,255,255,.16)';
        if (lit) { g.shadowColor = color; g.shadowBlur = 6; }
        g.beginPath(); g.arc(bx, by, lit ? 2.1 : 1.5, 0, 6.283); g.fill();
        g.shadowBlur = 0;
      }
    }

    // Marquee title text
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${Math.max(11, Math.min(15, Math.round(L.w * 0.024)))}px Inter,system-ui,sans-serif`;
    if (isFree) {
      g.fillStyle = '#52ff9e';
      g.shadowColor = '#52ff9e'; g.shadowBlur = 10;
      g.fillText(`★ FREE SPINS (${state.run.freeSpins}) ×2 ★`, L.x + L.w / 2, mqY + mqH / 2 + 0.5);
    } else if (hasWin) {
      g.fillStyle = '#ffd166';
      g.shadowColor = '#ffd166'; g.shadowBlur = 12;
      g.fillText(`★ WIN +${state.lastWin || state.result.total} ★`, L.x + L.w / 2, mqY + mqH / 2 + 0.5);
    } else {
      const titleGrad = g.createLinearGradient(mqX, mqY, mqX + mqW, mqY);
      titleGrad.addColorStop(0, '#4de8ff');
      titleGrad.addColorStop(0.5, '#ffd166');
      titleGrad.addColorStop(1, '#ff6b9d');
      g.fillStyle = titleGrad;
      g.shadowColor = 'rgba(255,209,102,.45)'; g.shadowBlur = 8;
      g.fillText('★ SLOT COLLECT ★', L.x + L.w / 2, mqY + mqH / 2 + 0.5);
    }
    g.shadowBlur = 0;

    // Recessed Reel Window Well
    const wx = L.gx - 8, wy = L.gy - 7, ww = L.gridW + 16, wh = L.gridH + 14;
    g.fillStyle = '#040511';
    roundRect(g, wx, wy, ww, wh, 12);
    g.fill();
    g.strokeStyle = 'rgba(255,209,102,.35)';
    g.lineWidth = 1.5;
    roundRect(g, wx, wy, ww, wh, 12);
    g.stroke();

    // Payline indicator markers (1-5) on left and right sides of the reel window
    const activeLines = new Set((state.result?.lines || []).map(l => l.line));
    const reels = state.run?.reelCount || 5;
    const rowOffsets = [0, 0, 0];
    for (let li = 0; li < PAYLINES.length; li++) {
      const color = PAYLINE_COLORS[li % PAYLINE_COLORS.length];
      const isLit = activeLines.has(li);
      const leftRow = PAYLINES[li][0];
      const rightRow = PAYLINES[li][Math.min(reels - 1, PAYLINES[li].length - 1)];
      const stagger = (rowOffsets[leftRow]++) * 11 - (leftRow === 0 || leftRow === 2 ? 6 : 0);
      const ly = L.gy + leftRow * L.cell + L.cell / 2 + stagger * 0.5;
      const ry = L.gy + rightRow * L.cell + L.cell / 2 + stagger * 0.5;

      for (const [mx, my] of [[wx - 11, ly], [wx + ww + 11, ry]]) {
        if (mx < L.x + 8 || mx > L.x + L.w - 8) continue;
        g.save();
        g.fillStyle = isLit ? color : 'rgba(20,24,52,.9)';
        g.strokeStyle = color;
        g.lineWidth = isLit ? 1.8 : 1;
        if (isLit) { g.shadowColor = color; g.shadowBlur = 10; }
        g.beginPath(); g.arc(mx, my, isLit ? 7.5 : 6, 0, 6.283); g.fill(); g.stroke();
        g.shadowBlur = 0;
        g.fillStyle = isLit ? '#070818' : color;
        g.font = '900 8px Inter,system-ui,sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(li + 1), mx, my + 0.5);
        g.restore();
      }
    }

    g.restore();
  }

  _anticipationReels(state, p, reels) {
    if (state.phase !== 'spinning') return null;
    const grid = state.grid || [];
    let scatters = 0;
    const firstCol = grid[0] || [];
    const stoppedCols = [];
    for (let c = 0; c < reels; c++) {
      if (p >= reelStopAt(c, reels)) {
        stoppedCols.push(c);
        for (let r = 0; r < 3; r++) {
          if (grid[c]?.[r] === SCATTER_IDX) scatters++;
        }
      }
    }
    if (scatters >= 2) return '#52ff9e';
    if (stoppedCols.length >= 2) {
      // Check if any payline has matching/wild symbols on all stopped reels so far
      for (const line of PAYLINES) {
        let target = null, ok = true;
        for (const c of stoppedCols) {
          const sym = grid[c]?.[line[c]];
          if (sym === undefined || sym === SCATTER_IDX) { ok = false; break; }
          if (sym === WILD_IDX) continue;
          if (target === null) target = sym;
          else if (sym !== target) { ok = false; break; }
        }
        if (ok && target !== null && target >= 3) return '#ffd166';
      }
    }
    return null;
  }

  reels(g, L, state, t) {
    const grid = state.grid || [];
    const reels = state.run?.reelCount || 5;
    const spinning = state.phase === 'spinning';
    const p = state.spinT || 0;
    const spriteSize = Math.max(48, Math.round(L.cell * 1.5));
    const anticipationColor = this._anticipationReels(state, p, reels);

    const winCells = new Set();
    if (state.phase === 'resolving' && state.result?.lines?.length) {
      for (const l of state.result.lines) {
        for (const cell of l.cells) winCells.add(`${cell.reel}:${cell.row}`);
      }
    }

    for (let c = 0; c < reels; c++) {
      const col = grid[c] || [];
      const stopAt = reelStopAt(c, reels);
      const isSpinningReel = spinning && p < stopAt;
      const rx = L.gx + c * L.cell;

      // Subtle reel drum background
      g.fillStyle = 'rgba(10,13,34,.92)';
      g.fillRect(rx + 2, L.gy, L.cell - 4, L.gridH);

      g.save();
      roundRect(g, rx + 2, L.gy, L.cell - 4, L.gridH, 6);
      g.clip();

      if (isSpinningReel) {
        const u = p / stopAt;
        const rem = Math.max(0, 1 - u);
        // Smoothly decelerating vertical strip scroll
        const totalTravel = (14 + c * 4) * L.cell;
        const eased = 1 - Math.pow(rem, 2.15);
        const scrollPx = eased * totalTravel;
        const blurAlpha = rem > 0.28 ? 0.35 : 0.15;

        for (let r = -1; r <= 3; r++) {
          const offsetPx = scrollPx % L.cell;
          const stepIndex = Math.floor(scrollPx / L.cell);
          const symIdx = Math.abs((c * 5 + r - stepIndex + 1000)) % SYMBOLS.length;
          const sprite = symbolSprite(symIdx, spriteSize);
          const cy = L.gy + r * L.cell + offsetPx;

          // Motion blur ghost above/below when spinning fast
          if (rem > 0.22) {
            g.globalAlpha = blurAlpha;
            g.drawImage(sprite, rx + 4, cy - L.cell * 0.22, L.cell - 8, L.cell * 1.18);
          }
          g.globalAlpha = rem > 0.35 ? 0.86 : 1;
          g.drawImage(sprite, rx + 3, cy + 2, L.cell - 6, L.cell - 6);
        }
        g.globalAlpha = 1;

        // Anticipation glow on spinning reel when near-miss / 2+ scatters
        if (anticipationColor) {
          g.strokeStyle = anticipationColor;
          g.lineWidth = 2.5;
          g.globalAlpha = 0.45 + 0.45 * Math.sin(t * 18);
          g.strokeRect(rx + 3, L.gy + 2, L.cell - 6, L.gridH - 4);
          g.globalAlpha = 1;
        }
      } else {
        // Landed reel with underdamped spring bounce settle
        let bounceY = 0;
        let justStopped = false;
        if (spinning && p >= stopAt) {
          const since = (p - stopAt) / 0.12;
          if (since < 1) {
            justStopped = true;
            bounceY = Math.sin(since * Math.PI * 2.5) * (1 - since) * (L.cell * 0.13);
          }
        }

        for (let r = 0; r < 3; r++) {
          const idx = col[r];
          const sprite = symbolSprite(idx === undefined ? 0 : idx, spriteSize);
          const cy = L.gy + r * L.cell + bounceY;
          const isWinCell = winCells.has(`${c}:${r}`);
          const pulse = isWinCell ? 1 + Math.sin(t * 10) * 0.055 : 1;
          const size = (L.cell - 6) * pulse;
          const off = (L.cell - 6 - size) / 2;
          g.drawImage(sprite, rx + 3 + off, cy + 2 + off, size, size);
        }

        if (justStopped) {
          g.fillStyle = '#52ff9e';
          g.globalAlpha = 0.75;
          g.fillRect(rx + 6, L.gy + 1, L.cell - 12, 3);
          g.globalAlpha = 1;
        }
      }

      g.restore();

      // Metallic drum divider between reels
      if (c < reels - 1) {
        const divX = L.gx + (c + 1) * L.cell;
        const divG = g.createLinearGradient(divX - 2, L.gy, divX + 2, L.gy);
        divG.addColorStop(0, 'rgba(0,0,0,.65)');
        divG.addColorStop(0.5, 'rgba(255,216,130,.22)');
        divG.addColorStop(1, 'rgba(0,0,0,.65)');
        g.fillStyle = divG;
        g.fillRect(divX - 1.5, L.gy, 3, L.gridH);
      }
    }
  }

  reelGlass(g, L) {
    // Cylindrical top/bottom drum shading + subtle curved glass sheen
    g.save();
    roundRect(g, L.gx - 4, L.gy - 3, L.gridW + 8, L.gridH + 6, 10);
    g.clip();

    const barrel = g.createLinearGradient(0, L.gy, 0, L.gy + L.gridH);
    barrel.addColorStop(0, 'rgba(0,0,0,.58)');
    barrel.addColorStop(0.16, 'rgba(0,0,0,.16)');
    barrel.addColorStop(0.38, 'rgba(255,255,255,.04)');
    barrel.addColorStop(0.55, 'rgba(0,0,0,0)');
    barrel.addColorStop(0.84, 'rgba(0,0,0,.20)');
    barrel.addColorStop(1, 'rgba(0,0,0,.64)');
    g.fillStyle = barrel;
    g.fillRect(L.gx - 4, L.gy - 3, L.gridW + 8, L.gridH + 6);

    // Subtle diagonal glass reflection highlight
    const sheen = g.createLinearGradient(L.gx, L.gy, L.gx + L.gridW * 0.45, L.gy + L.gridH * 0.45);
    sheen.addColorStop(0, 'rgba(255,255,255,.09)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,.02)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen;
    g.fillRect(L.gx, L.gy, L.gridW, L.gridH * 0.5);

    g.restore();
  }

  paylines(g, L, state, t) {
    const res = state.result;
    if (!res || !res.lines.length) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let li = 0; li < res.lines.length; li++) {
      const line = res.lines[li];
      const pts = line.cells.map(c => this.cellCenter(L, c.reel, c.row));
      const def = SYMBOLS[line.symbol];
      const color = def?.color || PAYLINE_COLORS[line.line % PAYLINE_COLORS.length];

      // Pulsing glowing payline path
      g.strokeStyle = color;
      g.lineWidth = 3.5 + Math.sin(t * 10 + li) * 1.4;
      g.shadowColor = color;
      g.shadowBlur = 18;
      g.globalAlpha = state.phase === 'resolving' ? 0.95 : 0.48;
      g.beginPath();
      pts.forEach((pt, i) => i ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y));
      g.stroke();

      // Glowing highlight frames around winning cells
      for (const c of line.cells) {
        const cx = L.gx + c.reel * L.cell + 4;
        const cy = L.gy + c.row * L.cell + 4;
        g.lineWidth = 2;
        g.globalAlpha = state.phase === 'resolving' ? 0.65 + 0.3 * Math.sin(t * 10) : 0.3;
        roundRect(g, cx, cy, L.cell - 8, L.cell - 8, 9);
        g.stroke();
      }

      // Traveling light orb along the winning payline
      if (pts.length >= 2) {
        const seg = (t * 2.4 + li * 0.25) % 1;
        const idxFloat = seg * (pts.length - 1);
        const i0 = Math.floor(idxFloat);
        const i1 = Math.min(pts.length - 1, i0 + 1);
        const f = idxFloat - i0;
        const ox = pts[i0].x + (pts[i1].x - pts[i0].x) * f;
        const oy = pts[i0].y + (pts[i1].y - pts[i0].y) * f;
        g.fillStyle = '#ffffff';
        g.globalAlpha = 0.9;
        g.beginPath(); g.arc(ox, oy, 4.5, 0, 6.283); g.fill();
      }
    }
    g.restore();
  }

  draw(state, t, dt) {
    const g = this.ctx;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    const off = this.p.offset();
    g.save();
    g.translate(off.x, off.y);
    this.backdrop(g, t);
    const L = this.layout(state);
    this.lever(g, L, state, t);
    this.cabinet(g, L, t, state);
    if (state.phase !== 'menu') {
      this.reels(g, L, state, t);
      this.reelGlass(g, L);
    }
    this.paylines(g, L, state, t);
    this.p.update(dt);
    this.p.draw(g, this.w, this.h);
    g.restore();
    this.lastLayout = L;
  }

  celebrate(state, result) {
    const L = this.lastLayout || this.layout(state);
    if (!result?.lines?.length) return;
    const bigWin = result.total > 80 || result.freeSpins > 0;

    for (const line of result.lines) {
      const color = SYMBOLS[line.symbol]?.color || '#ffd166';
      for (const c of line.cells) {
        const pt = this.cellCenter(L, c.reel, c.row);
        this.p.sparkle(pt.x, pt.y, color, bigWin ? 6 : 4);
      }
      const endCell = this.cellCenter(L, line.cells[line.cells.length - 1].reel, line.cells[0].row);
      this.p.burst(endCell.x, endCell.y, color, 20, 6);
      this.p.ring(endCell.x, endCell.y, color, 12);
      this.p.coinCascade(endCell.x, endCell.y, bigWin ? 14 : 8, bigWin ? 5.5 : 4);
      this.p.float(endCell.x, endCell.y - 22, `+${line.win}`, '#ffd166');
    }

    if (bigWin) {
      this.p.coinCascade(L.x + L.w / 2, L.y + L.marqueeH, 18, 6.5);
    }
    this.p.hit(bigWin ? 12 : 5, '#ffd166');
  }
}
