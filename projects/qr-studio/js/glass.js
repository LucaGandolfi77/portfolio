/* QR Studio — liquid glass: pointer sheen and Chromium-only edge refraction. */

export function isChromium() {
  return typeof navigator !== 'undefined' && !!navigator.userAgentData?.brands?.some(b => /chromium/i.test(b.brand));
}

export function supportsRefraction() {
  if (typeof document === 'undefined' || typeof CSS === 'undefined') return false;
  if (!isChromium()) return false;
  try {
    return CSS.supports('backdrop-filter', 'url(#qr-lg)') || CSS.supports('-webkit-backdrop-filter', 'url(#qr-lg)');
  } catch (e) { return false; }
}

function sdf(x, y, w, h, r) {
  const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/* Half-resolution displacement map: R/G encode the offset around 128. */
function displacementMap(w, h, radius = 30, bezel = 22) {
  const k = 0.5;
  const cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(cw, ch);
  const data = img.data;
  const r = Math.min(radius, Math.min(w, h) / 2) * k;
  const bez = Math.max(1, bezel * k);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const inset = -sdf(x + 0.5, y + 0.5, cw, ch, r);
      let nx = 0, ny = 0;
      if (inset > 0 && inset < bez) {
        const gx = sdf(x + 1.5, y + 0.5, cw, ch, r) - sdf(x - 0.5, y + 0.5, cw, ch, r);
        const gy = sdf(x + 0.5, y + 1.5, cw, ch, r) - sdf(x + 0.5, y - 0.5, cw, ch, r);
        const len = Math.hypot(gx, gy) || 1;
        const fall = (1 - inset / bez) ** 2;
        nx = gx / len * fall; ny = gy / len * fall;
      }
      const i = (y * cw + x) * 4;
      data[i] = Math.round(128 + nx * 127);
      data[i + 1] = Math.round(128 + ny * 127);
      data[i + 2] = 128; data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function ensureDefs() {
  let svg = document.getElementById('qr-lg-defs');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'qr-lg-defs';
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.appendChild(svg);
  }
  return svg;
}

let uid = 0;

export function enable(el, radius = 30, bezel = 22, scale = 14) {
  if (!el || !supportsRefraction()) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (el._qrGlass) return true;
  const id = 'qr-lg-' + (++uid), fid = id + '-f', mid = id + '-m';
  const ns = 'http://www.w3.org/2000/svg';
  const svg = ensureDefs();
  const filter = document.createElementNS(ns, 'filter');
  filter.setAttribute('id', fid);
  filter.setAttribute('x', '0'); filter.setAttribute('y', '0');
  filter.setAttribute('width', '100%'); filter.setAttribute('height', '100%');
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  const feImage = document.createElementNS(ns, 'feImage');
  feImage.setAttribute('id', mid);
  feImage.setAttribute('x', '0'); feImage.setAttribute('y', '0');
  feImage.setAttribute('preserveAspectRatio', 'none');
  feImage.setAttribute('result', 'map');
  const disp = document.createElementNS(ns, 'feDisplacementMap');
  disp.setAttribute('in', 'SourceGraphic');
  disp.setAttribute('in2', 'map');
  disp.setAttribute('scale', String(scale));
  disp.setAttribute('xChannelSelector', 'R');
  disp.setAttribute('yChannelSelector', 'G');
  filter.append(feImage, disp);
  svg.appendChild(filter);

  let timer = 0;
  const apply = () => {
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return;
    feImage.setAttribute('width', String(Math.round(r.width)));
    feImage.setAttribute('height', String(Math.round(r.height)));
    const map = displacementMap(r.width, r.height, radius, bezel);
    if (map) feImage.setAttribute('href', map);
  };
  apply();
  el.style.setProperty('--qr-lg-filter', `url(#${fid})`);
  el.classList.add('is-refracting');
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(apply, 180); });
    ro.observe(el);
    el._qrGlass = { ro, filter };
  } else {
    el._qrGlass = { filter };
  }
  return true;
}

export function initSheen(root = document) {
  if (typeof matchMedia !== 'function') return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  root.querySelectorAll?.('.glass').forEach(el => {
    if (el._qrSheen) return;
    el._qrSheen = true;
    const leave = () => { el.style.setProperty('--mx', '28%'); el.style.setProperty('--my', '0%'); };
    if (!reduce && fine) {
      let raf = 0;
      let lastEvent = null;
      const apply = () => {
        raf = 0;
        if (!lastEvent) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        el.style.setProperty('--mx', (((lastEvent.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (((lastEvent.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
      };
      const move = e => {
        lastEvent = e;
        if (!raf) raf = requestAnimationFrame(apply);
      };
      const reset = () => { lastEvent = null; leave(); };
      el.addEventListener('pointermove', move, { passive: true });
      el.addEventListener('pointerleave', reset, { passive: true });
    }
    leave();
  });
}

/* Leggero tilt 3D dell'emblema hero, solo desktop con puntatore preciso.
   Un solo listener con requestAnimationFrame, zero lavoro su touch/mobile. */
export function initTilt(hero) {
  if (!hero || typeof matchMedia !== 'function') return;
  if (!matchMedia('(pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const art = hero.querySelector('.qr-hero__art');
  if (!art || hero._qrTilt) return;
  hero._qrTilt = true;
  let raf = 0;
  let nextX = 0;
  let nextY = 0;
  const apply = () => {
    raf = 0;
    art.style.setProperty('--tilt-x', nextX.toFixed(2) + 'deg');
    art.style.setProperty('--tilt-y', nextY.toFixed(2) + 'deg');
  };
  const move = e => {
    const r = hero.getBoundingClientRect();
    if (!r.width || !r.height) return;
    nextX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2)) * 9;
    nextY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2)) * -7;
    if (!raf) raf = requestAnimationFrame(apply);
  };
  const leave = () => {
    nextX = 0; nextY = 0;
    if (!raf) raf = requestAnimationFrame(apply);
  };
  hero.addEventListener('pointermove', move, { passive: true });
  hero.addEventListener('pointerleave', leave, { passive: true });
}
