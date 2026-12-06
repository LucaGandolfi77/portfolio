/* Tiny AI — liquid glass: universal CSS layer + Chromium-only refraction */

export function isChromium() {
  return navigator.userAgentData?.brands?.some(b => /chromium/i.test(b.brand)) ?? false;
}

function sdf(x, y, w, h, r) {
  const qx = Math.abs(x - w / 2) - (w / 2 - r);
  const qy = Math.abs(y - h / 2) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

export function displacementMap(w, h, radius = 26, bezel = 18, scale = 24) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w)); canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d'), img = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const d = sdf(x, y, canvas.width, canvas.height, Math.min(radius, Math.min(w, h) / 2));
      const inset = -d;
      let dx = 0, dy = 0;
      if (inset > 0 && inset < bezel) {
        const nx = sdf(x + 1, y, canvas.width, canvas.height, radius) - sdf(x - 1, y, canvas.width, canvas.height, radius);
        const ny = sdf(x, y + 1, canvas.width, canvas.height, radius) - sdf(x, y - 1, canvas.width, canvas.height, radius);
        const len = Math.hypot(nx, ny) || 1;
        const falloff = Math.pow(1 - inset / bezel, 2);
        dx = nx / len * falloff; dy = ny / len * falloff;
      }
      const i = (y * canvas.width + x) * 4;
      img.data[i] = 128 + dx * scale; img.data[i + 1] = 128 + dy * scale;
      img.data[i + 2] = 128; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

let seq = 0;
function canRefract() {
  if (!isChromium()) return false;
  const mq = q => typeof matchMedia === 'function' && matchMedia(q).matches;
  /* Skip the costly SVG refraction on phones/tablets and for reduced motion/transparency. */
  return !(mq('(pointer: coarse)') || mq('(prefers-reduced-motion: reduce)') || mq('(prefers-reduced-transparency: reduce)'));
}

/* One filter per element: sharing a filter made every panel reuse the last map. */
export function enable(el, radius = 26, bezel = 18) {
  if (!el || !canRefract()) return false;
  let holder = document.getElementById('lg-filters');
  if (!holder) {
    holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    holder.id = 'lg-filters'; holder.setAttribute('aria-hidden', 'true');
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.appendChild(holder);
  }
  const id = 'lg-refract-' + (++seq);
  holder.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feImage x="0" y="0" preserveAspectRatio="none" result="map"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="22" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`);
  const filter = holder.querySelector('#' + id), map = filter.querySelector('feImage');
  let timer = null, lastW = 0, lastH = 0;
  const apply = () => {
    const r = el.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w < 2 || h < 2 || (w === lastW && h === lastH)) return;
    lastW = w; lastH = h;
    map.setAttribute('width', String(w)); map.setAttribute('height', String(h));
    map.setAttribute('href', displacementMap(w, h, radius, bezel));
    el.style.setProperty('--lg-filter', `url(#${id})`);
    el.classList.add('is-refracting');
  };
  apply();
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(apply, 180); }).observe(el);
  return true;
}
