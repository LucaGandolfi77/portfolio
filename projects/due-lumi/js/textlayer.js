/* I DUE LUMI — Livello di testo ad alta risoluzione
   Il canvas di gioco è 240×160 e viene ingrandito con pixel-art: scrivere
   testo lì dentro rende le lettere illeggibili. Questo secondo canvas ha la
   risoluzione reale dello schermo, quindi il testo resta nitido a ogni scala. */
const TXC = document.getElementById('tx');
let TXCTX = null;

function resizeText(scale){
  if (!TXC) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = CANVAS.getBoundingClientRect();
  const cssW = rect.width > 0 ? rect.width : W * (scale || 1);
  const cssH = rect.height > 0 ? rect.height : H * (scale || 1);
  const s = cssW / W;
  TXC.width = Math.max(1, Math.round(cssW * dpr));
  TXC.height = Math.max(1, Math.round(cssH * dpr));
  TXCTX = TXC.getContext('2d');
  TXCTX.setTransform(s * dpr, 0, 0, (cssH / H) * dpr, 0, 0);
  TXCTX.imageSmoothingEnabled = false;
  TXCTX.textBaseline = 'alphabetic';
}

function clearText(){
  if (TXCTX) TXCTX.clearRect(0, 0, W, H);
}

function text(str, x, y, size, color, align){
  if (!TXCTX || !str) return;
  const g = TXCTX;
  g.save();
  g.font = '700 ' + size + 'px "Inter Local", Inter, ui-sans-serif, system-ui, sans-serif';
  g.textAlign = align || 'left';
  const w = g.measureText(str).width;
  const bx = align === 'center' ? x - w / 2 : (align === 'right' ? x - w : x);
  g.fillStyle = 'rgba(9,7,6,.78)';
  g.fillRect(bx - 4, y - size + 2, w + 8, size + 6);
  g.fillStyle = color || '#f7e8c9';
  g.shadowColor = 'rgba(0,0,0,.95)';
  g.shadowBlur = 3;
  g.fillText(str, x, y);
  g.restore();
}

resizeText(CANVAS._scale || 1);
window.addEventListener('resize', () => resizeText(CANVAS._scale || 1));
