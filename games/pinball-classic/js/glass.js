/* Pinball Classic 3D — liquid glass: pointer sheen and Chromium SVG refraction */

export function isChromium() {
  return !!navigator.userAgentData?.brands?.some(b => /chromium/i.test(b.brand));
}

export function supportsRefraction() {
  if (!isChromium()) return false;
  try {
    return CSS.supports('backdrop-filter', 'url(#lg)') || CSS.supports('-webkit-backdrop-filter', 'url(#lg)');
  } catch (err) { return false; }
}

function sdf(x, y, w, h, r) {
  const qx = Math.abs(x - w / 2) - (w / 2 - r);
  const qy = Math.abs(y - h / 2) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/* R/G channels store the displacement vector centred on 128 for feDisplacementMap. */
export function displacementMap(w, h, radius = 26, bezel = 20) {
  const k = 0.5;
  const cw = Math.max(2, Math.round(w * k));
  const ch = Math.max(2, Math.round(h * k));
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

let uid = 0;

export function enable(el, radius = 26, bezel = 20, scale = 14) {
  if (!el || !supportsRefraction()) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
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
  const ro = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(apply, 200); });
  ro.observe(el);
  el._lg = { ro, filter, timer };
  return true;
}

/* Subtle specular sheen following the pointer across glass panels. */
export function initSheen(root = document) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelectorAll?.('.glass').forEach(el => {
    if (el._sheen) return;
    el._sheen = true;
    const move = e => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      el.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
    };
    const leave = () => { el.style.setProperty('--mx', '30%'); el.style.setProperty('--my', '0%'); };
    if (!reduce) {
      el.addEventListener('pointermove', move, { passive: true });
      el.addEventListener('pointerleave', leave, { passive: true });
    }
    leave();
  });
}

/* Progressive enhancement: only large visible panels on fine-pointer desktop. */
export function initGlass(root = document) {
  initSheen(root);
  const canEnhance = supportsRefraction()
    && matchMedia('(pointer: fine)').matches
    && !matchMedia('(prefers-reduced-motion: reduce)').matches
    && !navigator.connection?.saveData
    && window.innerWidth >= 900;
  if (!canEnhance) return;
  const targets = root.querySelectorAll?.('.js-refract') || [];
  let shown = 0;
  const activate = (el) => {
    if (shown >= 2) return;
    if (enable(el, 26, 20, 14)) shown++;
  };
  if (typeof IntersectionObserver === 'function') {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        activate(entry.target);
      });
    }, { threshold: 0.1 });
    targets.forEach(el => io.observe(el));
  } else {
    targets.forEach(activate);
  }
}
