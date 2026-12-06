/* Card artwork, drawn on 2D canvases: the printed face, a finish mask (R foil, G spot-UV gloss, B icy sole),
 * an emboss height map, a hidden UV layer (Collab and F&F only) and the shared card back.
 * All designs are original to SOLE // VAULT. */
import { hasUv } from '../logic/eggs.js';

export const CW = 512;
export const CH = 716;
const ART = { x: 36, y: 74, w: 440, h: 300 };

const RAR_STYLE = {
  GR:     { border: ['#8d929a', '#5b6068'], paper: '#e9e6df', ink: '#151515', label: 'GR' },
  QS:     { border: ['#5ab8ff', '#1f5f9c'], paper: '#f6f7f9', ink: '#111', label: 'QS' },
  T0:     { border: ['#e4e8ee', '#7b828c'], paper: '#c9ced6', ink: '#111', label: 'TIER ZERO' },
  COLLAB: { border: ['#ff5fd2', '#5f6bff'], paper: '#16131f', ink: '#fff', label: 'COLLAB' },
  SAMPLE: { border: ['#e9e4d6', '#b7ad94'], paper: '#173a7a', ink: '#eaf2ff', label: 'SAMPLE' },
  FNF:    { border: ['#fff1b0', '#b8861c'], paper: '#d8a93a', ink: '#1d1300', label: 'F&F' },
  GRAIL:  { border: ['#ffffff', '#9a9aa8'], paper: '#08080c', ink: '#fff', label: '1-OF-1 GRAIL' },
};

function mk(w = CW, h = CH) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function treadPattern(g, x, y, w, h, color, alpha = 1) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = 3;
  for (let i = -h; i < w + h; i += 14) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + h * 0.6, y + h); g.stroke(); }
  for (let cx = x + 30; cx < x + w; cx += 90) { g.beginPath(); g.arc(cx, y + h / 2, h * 0.32, 0, 7); g.stroke(); }
  g.restore();
}

function wrap(g, text, x, y, maxW, lh, maxLines = 3) {
  const words = text.split(' ');
  let line = '';
  let n = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y + n * lh);
      line = w;
      if (++n >= maxLines) return;
    } else line = test;
  }
  g.fillText(line, x, y + n * lh);
}

/** Draws everything for one card. `art` is a canvas with the shoe on transparent background. */
export function drawCard(cat, s, art, { flair = [] } = {}) {
  const st = RAR_STYLE[s.rarity];
  const brand = cat.brands[s.brand];
  const designer = cat.designers[s.designer];
  const collab = s.collab ? cat.collabs[s.collab] : null;
  const full = s.rarity === 'FNF' || s.rarity === 'GRAIL';
  const icy = s.materials.sole === 'icy' || flair.includes('icy');

  const [face, g] = mk();
  const [mask, m] = mk(256, 358);
  const [emb, e] = mk(256, 358);
  m.scale(0.5, 0.5);
  e.scale(0.5, 0.5);
  m.fillStyle = '#000'; m.fillRect(0, 0, CW, CH);
  e.fillStyle = '#808080'; e.fillRect(0, 0, CW, CH);

  // border (metal gradient)
  const bg = g.createLinearGradient(0, 0, CW, CH);
  bg.addColorStop(0, st.border[0]); bg.addColorStop(0.5, st.border[1]); bg.addColorStop(1, st.border[0]);
  g.fillStyle = bg; rr(g, 0, 0, CW, CH, 30); g.fill();
  m.fillStyle = s.rarity === 'GR' ? '#300000' : '#ff0000';   // foil on the border, weak for GR
  rr(m, 0, 0, CW, CH, 30); m.fill();
  m.fillStyle = '#000'; rr(m, 16, 16, CW - 32, CH - 32, 20); m.fill();
  e.fillStyle = '#a8a8a8'; rr(e, 4, 4, CW - 8, CH - 8, 28); e.fill();
  e.fillStyle = '#808080'; rr(e, 16, 16, CW - 32, CH - 32, 20); e.fill();

  // paper
  g.fillStyle = st.paper; rr(g, 16, 16, CW - 32, CH - 32, 20); g.fill();
  g.save(); rr(g, 16, 16, CW - 32, CH - 32, 20); g.clip();
  switch (s.rarity) {
    case 'GR': {
      const tint = cat.packs.find((p) => p.id === s.theme)?.colors[0] ?? '#333';
      g.fillStyle = tint; g.globalAlpha = 0.14; g.fillRect(0, 0, CW, CH); g.globalAlpha = 1;
      break;
    }
    case 'QS':
      g.fillStyle = '#4fb3ff'; g.fillRect(16, 16, CW, 44);
      break;
    case 'T0':
      for (let y = 0; y < CH; y += 3) { g.fillStyle = `rgba(255,255,255,${0.05 + ((y * 37) % 11) / 90})`; g.fillRect(0, y, CW, 1); }
      treadPattern(e, 16, 16, CW - 32, CH - 32, '#c8c8c8');
      treadPattern(g, 16, 16, CW - 32, CH - 32, 'rgba(255,255,255,0.18)');
      break;
    case 'COLLAB':
      for (let i = -CH; i < CW; i += 26) {
        g.fillStyle = `hsla(${(i * 1.3 + 360) % 360},90%,60%,0.22)`;
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 13, 0); g.lineTo(i + 13 + CH * 0.5, CH); g.lineTo(i + CH * 0.5, CH); g.fill();
      }
      break;
    case 'SAMPLE':
      g.strokeStyle = 'rgba(160,200,255,0.25)'; g.lineWidth = 1;
      for (let x = 0; x < CW; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, CH); g.stroke(); }
      for (let y = 0; y < CH; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(CW, y); g.stroke(); }
      g.strokeStyle = 'rgba(200,225,255,0.45)';
      for (let x = 0; x < CW; x += 80) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, CH); g.stroke(); }
      for (let y = 0; y < CH; y += 80) { g.beginPath(); g.moveTo(0, y); g.lineTo(CW, y); g.stroke(); }
      break;
    case 'FNF': {
      const gr = g.createRadialGradient(CW / 2, 220, 40, CW / 2, 300, 520);
      gr.addColorStop(0, '#fff6cf'); gr.addColorStop(0.5, '#e2b34a'); gr.addColorStop(1, '#7c5413');
      g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
      m.fillStyle = '#ff0000'; m.fillRect(16, 16, CW - 32, CH - 32);
      break;
    }
    case 'GRAIL':
      for (let i = 0; i < 160; i++) {
        const x = (i * 97) % CW, y = (i * 211) % CH, r = (i % 5) * 0.5 + 0.5;
        g.fillStyle = `rgba(255,255,255,${0.2 + (i % 7) / 10})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      m.fillStyle = '#ff0000'; m.fillRect(16, 16, CW - 32, CH - 32);
      treadPattern(e, 16, CH - 170, CW - 32, 150, '#b0b0b0');
      break;
  }
  g.restore();

  // header
  g.fillStyle = st.ink;
  g.font = '800 19px Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText((collab ? `${brand.name} × ${collab.name}` : brand.name).toUpperCase(), 34, 44, 330);
  const label = st.label;
  g.font = '900 16px Arial, sans-serif';
  const lw = g.measureText(label).width + 18;
  g.fillStyle = s.rarity === 'GRAIL' ? '#fff' : st.border[1];
  rr(g, CW - 34 - lw, 30, lw, 28, 14); g.fill();
  g.fillStyle = s.rarity === 'GRAIL' ? '#000' : '#fff';
  g.fillText(label, CW - 34 - lw + 9, 45);

  // art window
  const a = full ? { x: 20, y: 70, w: CW - 40, h: 360 } : ART;
  if (!full) {
    g.save();
    rr(g, a.x, a.y, a.w, a.h, 12); g.clip();
    const wg = g.createLinearGradient(0, a.y, 0, a.y + a.h);
    if (s.rarity === 'SAMPLE') { wg.addColorStop(0, 'rgba(255,255,255,0.06)'); wg.addColorStop(1, 'rgba(255,255,255,0.12)'); }
    else if (s.rarity === 'COLLAB') { wg.addColorStop(0, '#2a2140'); wg.addColorStop(1, '#0d0a16'); }
    else { wg.addColorStop(0, '#ffffff'); wg.addColorStop(1, s.rarity === 'T0' ? '#b9c0ca' : '#dcd8cf'); }
    g.fillStyle = wg; g.fillRect(a.x, a.y, a.w, a.h);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(a.x + a.w / 2, a.y + a.h - 46, a.w * 0.36, 12, 0, 0, 7); g.fill();
    g.restore();
    g.strokeStyle = s.rarity === 'COLLAB' ? '#ff5fd2' : 'rgba(0,0,0,0.25)';
    g.lineWidth = s.rarity === 'COLLAB' ? 4 : 2;
    if (s.rarity === 'COLLAB') g.setLineDash([14, 6]);
    rr(g, a.x, a.y, a.w, a.h, 12); g.stroke();
    g.setLineDash([]);
    if (s.rarity === 'COLLAB') { g.strokeStyle = '#7cf0ff'; g.lineWidth = 2; rr(g, a.x + 7, a.y + 7, a.w - 14, a.h - 14, 8); g.stroke(); }
    // spot UV on the art (QS), soft gloss on others
    m.fillStyle = s.rarity === 'QS' ? '#00ff00' : s.rarity === 'GR' ? '#000000' : '#007700';
    rr(m, a.x, a.y, a.w, a.h, 12); m.fill();
  }
  if (art) {
    const scale = full ? 1.18 : 1.1;
    const w = a.w * scale, h = (w * art.height) / art.width;
    const x = a.x + (a.w - w) / 2, y = a.y + (a.h - h) / 2 + (full ? 30 : 6);
    if (s.rarity === 'SAMPLE') { g.save(); g.globalAlpha = 0.92; g.drawImage(art, x, y, w, h); g.restore(); }
    else g.drawImage(art, x, y, w, h);
    if (full) { m.fillStyle = '#000000'; m.globalCompositeOperation = 'source-over'; }
    if (icy) { m.fillStyle = '#0000ff'; m.globalCompositeOperation = 'lighter'; m.fillRect(x + w * 0.1, y + h * 0.7, w * 0.8, h * 0.14); m.globalCompositeOperation = 'source-over'; }
  }

  // name block
  let y = full ? 470 : 410;
  if (full) { g.fillStyle = 'rgba(0,0,0,0.35)'; rr(g, 26, y - 34, CW - 52, 120, 12); g.fill(); }
  g.fillStyle = full ? '#fff' : st.ink;
  g.font = '900 36px "Arial Narrow", Arial, sans-serif';
  g.fillText(s.name.toUpperCase(), 36, y, CW - 72);
  g.font = 'italic 700 22px Arial, sans-serif';
  g.fillText(`“${s.colourway}”`, 36, y + 34, CW - 72);
  if (s.rarity === 'QS') { m.fillStyle = '#00ff00'; m.fillRect(30, y - 22, CW - 60, 66); }

  // stats
  y = full ? 590 : 490;
  const labels = [['HYPE', 'hype'], ['HERIT', 'heritage'], ['COMF', 'comfort'], ['CRAFT', 'craft']];
  const bw = (CW - 72 - 30) / 4;
  labels.forEach(([l, k], i) => {
    const x = 36 + i * (bw + 10);
    g.fillStyle = full ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.08)';
    if (s.rarity === 'COLLAB' || s.rarity === 'SAMPLE' || s.rarity === 'GRAIL') g.fillStyle = 'rgba(255,255,255,0.1)';
    rr(g, x, y, bw, 62, 10); g.fill();
    g.fillStyle = full ? '#fff' : st.ink;
    g.font = '900 30px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(String(s.stats[k]), x + bw / 2, y + 24);
    g.font = '700 13px monospace';
    g.fillText(l, x + bw / 2, y + 50);
    g.textAlign = 'left';
  });

  if (!full) {
    // embossed midsole strip with lore
    y = 568;
    g.fillStyle = 'rgba(0,0,0,0.06)'; rr(g, 30, y, CW - 60, 62, 8); g.fill();
    treadPattern(e, 30, y, CW - 60, 62, s.rarity === 'GR' ? '#949494' : '#b4b4b4');
    g.fillStyle = st.ink; g.globalAlpha = 0.82;
    g.font = '15px Georgia, serif';
    wrap(g, s.lore, 40, y + 16, CW - 80, 18, 3);
    g.globalAlpha = 1;
  }

  // footer
  y = CH - 46;
  g.fillStyle = full ? '#fff' : st.ink;
  g.font = '700 14px monospace';
  g.fillText(`${s.sku} · ${s.year} · ${designer.name}`, 36, y, CW - 150);
  g.textAlign = 'right';
  g.fillText(s.retail ? `$${s.retail}` : 'NOT FOR SALE', CW - 36, y);
  g.textAlign = 'left';
  g.font = '800 13px Arial';
  g.fillText(s.synergy.toUpperCase(), 36, y + 20);

  if (s.rarity === 'SAMPLE') {
    g.save();
    g.translate(CW / 2, 300); g.rotate(-0.22);
    g.strokeStyle = '#e0242f'; g.fillStyle = '#e0242f'; g.lineWidth = 4;
    g.font = '900 34px Arial'; g.textAlign = 'center';
    g.globalAlpha = 0.85;
    rr(g, -170, -34, 340, 60, 6); g.stroke();
    g.fillText('NOT FOR RESALE', 0, 2);
    g.restore();
  }

  const uv = hasUv(s) ? drawUv(cat, s) : null;
  return { face, mask, emboss: emb, uv };
}

function drawUv(cat, s) {
  const [c, g] = mk(256, 358);
  g.scale(0.5, 0.5);
  g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
  g.strokeStyle = '#39ff88'; g.lineWidth = 3; g.setLineDash([10, 8]);
  rr(g, 26, 26, CW - 52, CH - 52, 16); g.stroke();
  rr(g, ART.x - 6, ART.y - 6, ART.w + 12, ART.h + 12, 14); g.stroke();
  g.setLineDash([]);
  g.fillStyle = 'rgba(120,220,255,0.18)';
  g.font = '900 26px Arial';
  for (let y = 120; y < CH; y += 70) for (let x = (y / 70) % 2 ? 20 : 80; x < CW; x += 150) {
    g.save(); g.translate(x, y); g.rotate(-0.5); g.fillText(cat.brands[s.brand].name.split(' ')[0].toUpperCase(), 0, 0); g.restore();
  }
  g.save(); g.translate(CW - 150, CH - 160); g.rotate(-0.18);
  g.strokeStyle = '#ff4fd8'; g.fillStyle = '#ff4fd8'; g.lineWidth = 3;
  rr(g, -110, -40, 230, 82, 6); g.stroke();
  g.font = '900 20px monospace'; g.textAlign = 'center';
  g.fillText('FACTORY 07', 5, -10);
  g.font = '700 15px monospace';
  g.fillText(`LOT ${String((s.year * 7) % 9000).padStart(4, '0')} · QC ✓`, 5, 18);
  g.restore();
  g.fillStyle = '#ffe14a'; g.font = '700 16px monospace';
  g.fillText(`AUTH ${s.sku.replace(/-/g, '')}`, 40, CH - 70);
  return c;
}

let backCanvas = null;
export function drawBack() {
  if (backCanvas) return backCanvas;
  const [c, g] = mk();
  g.fillStyle = '#0d0d10'; rr(g, 0, 0, CW, CH, 30); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1;
  for (let x = 16; x < CW; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, CH); g.stroke(); }
  for (let y = 16; y < CH; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(CW, y); g.stroke(); }
  g.strokeStyle = '#d7ff3a'; g.lineWidth = 6; rr(g, 22, 22, CW - 44, CH - 44, 22); g.stroke();
  g.fillStyle = '#f1efe9'; g.textAlign = 'center'; g.font = '900 64px "Arial Narrow", Arial';
  g.fillText('SOLE', CW / 2, CH / 2 - 30);
  g.fillStyle = '#d7ff3a'; g.fillText('//', CW / 2, CH / 2 + 30);
  g.fillStyle = '#f1efe9'; g.fillText('VAULT', CW / 2, CH / 2 + 90);
  g.font = '700 16px monospace'; g.fillStyle = 'rgba(241,239,233,0.6)';
  g.fillText('AUTHENTIC · DEADSTOCK · OG BOX', CW / 2, CH - 70);
  backCanvas = c;
  return c;
}
