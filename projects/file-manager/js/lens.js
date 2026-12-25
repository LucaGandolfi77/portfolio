// Real refraction for the floating controls, where the browser supports SVG
// filters inside backdrop-filter (Chromium today). Safari and Firefox parse the
// syntax but draw nothing, so this is enabled only after a capability check;
// everywhere else the CSS blur + highlight glass is used.
//
// For each glass control we draw a displacement map whose pixels push the
// backdrop inward near the rounded edge, like light bending in a thick lens.

let ro = null;
let enabled = false;
let counter = 0;

function supportsLens() {
  const brands = navigator.userAgentData?.brands?.map((b) => b.brand) || [];
  const chromium = brands.some((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b));
  if (!chromium) return false;
  if (!CSS.supports('backdrop-filter', 'url(#x) blur(1px)')) return false;
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return false;
  if (matchMedia('(prefers-contrast: more)').matches) return false;
  return true;
}

function displacementMap(w, h, radius) {
  const scale = 1; // map resolution = element CSS pixels (small elements only)
  const W = Math.max(2, Math.round(w * scale)), H = Math.max(2, Math.round(h * scale));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const r = Math.min(radius * scale, W / 2, H / 2);
  const edge = Math.max(8, Math.min(H, W) * 0.42); // bending zone width
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // nearest point on the inner rectangle (rounded-rect skeleton)
      const cx = Math.min(Math.max(x + 0.5, r), W - r);
      const cy = Math.min(Math.max(y + 0.5, r), H - r);
      let dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const len = Math.hypot(dx, dy);
      // distance from the outer border, inward
      let dist;
      if (len > 0) { dist = r - len; dx /= len; dy /= len; }
      else {
        const dl = x + 0.5, dr = W - x - 0.5, dt = y + 0.5, db = H - y - 0.5;
        dist = Math.min(dl, dr, dt, db);
        if (dist === dl) { dx = -1; dy = 0; } else if (dist === dr) { dx = 1; dy = 0; } else if (dist === dt) { dx = 0; dy = -1; } else { dx = 0; dy = 1; }
      }
      const tt = Math.max(0, Math.min(1, 1 - dist / edge));
      const mag = tt * tt; // stronger right at the rim
      const i = (y * W + x) * 4;
      // sample from further inside: displacement points against the outward normal
      img.data[i] = 128 - dx * mag * 127;
      img.data[i + 1] = 128 - dy * mag * 127;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

function build(elm) {
  const rect = elm.getBoundingClientRect();
  const w = Math.round(rect.width), h = Math.round(rect.height);
  if (w < 4 || h < 4 || w * h > 600 * 140) { elm.style.removeProperty('--lens'); return; }
  const key = `${w}x${h}`;
  if (elm.dataset.lensKey === key) return;
  elm.dataset.lensKey = key;
  const radius = parseFloat(getComputedStyle(elm).borderTopLeftRadius) || h / 2;
  const id = elm.dataset.lensId || `lens${++counter}`;
  elm.dataset.lensId = id;
  const defs = document.querySelector('#lensDefs defs');
  let f = document.getElementById(id);
  if (!f) {
    f = document.createElementNS('http://www.w3.org/2000/svg', 'filter');
    f.id = id;
    f.setAttribute('color-interpolation-filters', 'sRGB');
    defs.append(f);
  }
  f.setAttribute('x', '0'); f.setAttribute('y', '0');
  f.setAttribute('width', String(w)); f.setAttribute('height', String(h));
  f.setAttribute('filterUnits', 'userSpaceOnUse');
  f.setAttribute('primitiveUnits', 'userSpaceOnUse');
  f.innerHTML = `<feImage href="${displacementMap(w, h, radius)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${Math.round(Math.min(34, h * 0.5))}" xChannelSelector="R" yChannelSelector="G"/>`;
  elm.style.setProperty('--lens', `url(#${id})`);
}

export function setupLens() {
  const want = document.documentElement.dataset.glass !== 'reduced' && supportsLens();
  document.documentElement.classList.toggle('refract', want);
  if (want === enabled) { if (want) document.querySelectorAll('.glass.lens').forEach(build); return; }
  enabled = want;
  if (!want) { ro?.disconnect(); return; }
  ro = new ResizeObserver((entries) => { for (const e of entries) build(e.target); });
  document.querySelectorAll('.glass.lens').forEach((elm) => ro.observe(elm));
}

export function lensActive() { return enabled; }
