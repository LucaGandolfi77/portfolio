/* Crypto Lab — liquid glass helpers: pointer sheen + progressive SVG refraction */

let sheenBound = false;
let observerBound = false;
let uid = 0;

function isChromium() {
  return !!(navigator.userAgentData && navigator.userAgentData.brands &&
    navigator.userAgentData.brands.some((b) => /chromium/i.test(b.brand)));
}

export function supportsRefraction() {
  if (!isChromium()) return false;
  try {
    return CSS.supports('backdrop-filter', 'url(#lg)') || CSS.supports('-webkit-backdrop-filter', 'url(#lg)');
  } catch (err) { return false; }
}

function motionAllowed() {
  if (document.documentElement.dataset.motion === 'off') return false;
  if (document.body && document.body.classList.contains('perf')) return false;
  try { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (err) { return true; }
}

function sdf(x, y, w, h, r) {
  const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function displacementMap(w, h, radius, bezel) {
  const k = 0.5;
  const cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(cw, ch);
  const r = Math.min(radius, Math.min(w, h) / 2) * k;
  const bez = Math.max(1, bezel * k);
  const data = img.data;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const d = sdf(x + 0.5, y + 0.5, cw, ch, r);
      const inset = -d;
      let nx = 0, ny = 0;
      if (inset > 0 && inset < bez) {
        const gx = sdf(x + 1.5, y + 0.5, cw, ch, r) - sdf(x - 0.5, y + 0.5, cw, ch, r);
        const gy = sdf(x + 0.5, y + 1.5, cw, ch, r) - sdf(x + 0.5, y - 0.5, cw, ch, r);
        const len = Math.hypot(gx, gy) || 1;
        const fall = Math.pow(1 - inset / bez, 2);
        nx = gx / len * fall; ny = gy / len * fall;
      }
      const i = (y * cw + x) * 4;
      data[i] = Math.round(128 + nx * 127);
      data[i + 1] = Math.round(128 + ny * 127);
      data[i + 2] = 128; data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

function ensureDefs() {
  let svg = document.getElementById('lg-defs');
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'lg-defs';
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.appendChild(svg);
  }
  return svg;
}

function enable(el, radius = 30, bezel = 22, scale = 16) {
  if (!el || !supportsRefraction() || !motionAllowed()) return false;
  if (el._lg) return true;
  const id = 'lg-refract-' + (++uid);
  const fid = id + '-f', mid = id + '-m';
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
    feImage.setAttribute('href', displacementMap(r.width, r.height, radius, bezel));
  };
  apply();
  el.style.setProperty('--lg-filter', `url(#${fid})`);
  el.classList.add('is-refracting');
  const ro = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(apply, 180);
  });
  ro.observe(el);
  el._lg = { ro, filter, timer };
  return true;
}

function disable(el) {
  if (!el || !el._lg) {
    if (el) {
      el.classList.remove('is-refracting');
      el.style.removeProperty('--lg-filter');
    }
    return;
  }
  clearTimeout(el._lg.timer);
  try { el._lg.ro.disconnect(); } catch (err) {}
  try { el._lg.filter.remove(); } catch (err) {}
  el.classList.remove('is-refracting');
  el.style.removeProperty('--lg-filter');
  delete el._lg;
}

export function refreshGlass() {
  const els = document.querySelectorAll('[data-refract]');
  const allow = motionAllowed() && supportsRefraction() && window.innerWidth >= 900;
  for (const el of els) {
    if (allow) {
      const radius = parseInt(el.getAttribute('data-refract-radius') || '30', 10);
      const bezel = parseInt(el.getAttribute('data-refract-bezel') || '22', 10);
      enable(el, radius, bezel, 14);
    } else {
      disable(el);
    }
  }
}

function bindSheen() {
  if (sheenBound) return;
  sheenBound = true;
  document.addEventListener('pointermove', (event) => {
    if (!motionAllowed()) return;
    const card = event.target && event.target.closest ? event.target.closest('.glass') : null;
    if (!card) return;
    const r = card.getBoundingClientRect();
    if (!r.width || !r.height) return;
    card.style.setProperty('--mx', (((event.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
    card.style.setProperty('--my', (((event.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
  }, { passive: true });
  document.addEventListener('pointerout', (event) => {
    const card = event.target && event.target.closest ? event.target.closest('.glass') : null;
    if (!card) return;
    if (event.relatedTarget && card.contains(event.relatedTarget)) return;
    card.style.setProperty('--mx', '28%');
    card.style.setProperty('--my', '0%');
  }, { passive: true });
}

export function initGlass() {
  bindSheen();
  if (!observerBound) {
    observerBound = true;
    let scheduled = false;
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; refreshGlass(); });
    };
    try {
      new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion', 'data-theme'] });
    } catch (err) {}
    window.addEventListener('resize', schedule, { passive: true });
  }
  refreshGlass();
}
