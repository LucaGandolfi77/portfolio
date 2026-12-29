/* GBA Arcade — liquid glass: pointer sheen, theme-aware refraction (Chromium) */
(function () {
  'use strict';

  function isChromium() {
    return !!(navigator.userAgentData && navigator.userAgentData.brands &&
      navigator.userAgentData.brands.some(function (b) { return /chromium/i.test(b.brand); }));
  }

  function supportsRefraction() {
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
    var qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  }

  function displacementMap(w, h, radius, bezel) {
    var k = 0.5;
    var cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
    var c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(cw, ch);
    var r = Math.min(radius, Math.min(w, h) / 2) * k;
    var bez = Math.max(1, bezel * k);
    var data = img.data;
    for (var y = 0; y < ch; y++) {
      for (var x = 0; x < cw; x++) {
        var d = sdf(x + 0.5, y + 0.5, cw, ch, r);
        var inset = -d;
        var nx = 0, ny = 0;
        if (inset > 0 && inset < bez) {
          var gx = sdf(x + 1.5, y + 0.5, cw, ch, r) - sdf(x - 0.5, y + 0.5, cw, ch, r);
          var gy = sdf(x + 0.5, y + 1.5, cw, ch, r) - sdf(x + 0.5, y - 0.5, cw, ch, r);
          var len = Math.hypot(gx, gy) || 1;
          var fall = Math.pow(1 - inset / bez, 2);
          nx = gx / len * fall; ny = gy / len * fall;
        }
        var i = (y * cw + x) * 4;
        data[i] = Math.round(128 + nx * 127);
        data[i + 1] = Math.round(128 + ny * 127);
        data[i + 2] = 128; data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  function ensureDefs() {
    var svg = document.getElementById('lg-defs');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'lg-defs';
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
      document.body.appendChild(svg);
    }
    return svg;
  }

  var uid = 0;

  function enable(el, radius, bezel, scale) {
    radius = radius || 30;
    bezel = bezel || 22;
    scale = scale || 16;
    if (!el || !supportsRefraction() || !motionAllowed()) return false;
    if (el._lg) return true;
    var id = 'lg-refract-' + (++uid);
    var fid = id + '-f', mid = id + '-m';
    var ns = 'http://www.w3.org/2000/svg';
    var svg = ensureDefs();
    var filter = document.createElementNS(ns, 'filter');
    filter.setAttribute('id', fid);
    filter.setAttribute('x', '0'); filter.setAttribute('y', '0');
    filter.setAttribute('width', '100%'); filter.setAttribute('height', '100%');
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    var feImage = document.createElementNS(ns, 'feImage');
    feImage.setAttribute('id', mid);
    feImage.setAttribute('x', '0'); feImage.setAttribute('y', '0');
    feImage.setAttribute('preserveAspectRatio', 'none');
    feImage.setAttribute('result', 'map');
    var disp = document.createElementNS(ns, 'feDisplacementMap');
    disp.setAttribute('in', 'SourceGraphic');
    disp.setAttribute('in2', 'map');
    disp.setAttribute('scale', String(scale));
    disp.setAttribute('xChannelSelector', 'R');
    disp.setAttribute('yChannelSelector', 'G');
    filter.append(feImage, disp);
    svg.appendChild(filter);

    var timer = 0;
    function apply() {
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      feImage.setAttribute('width', String(Math.round(r.width)));
      feImage.setAttribute('height', String(Math.round(r.height)));
      feImage.setAttribute('href', displacementMap(r.width, r.height, radius, bezel));
    }
    apply();
    el.style.setProperty('--lg-filter', 'url(#' + fid + ')');
    el.classList.add('is-refracting');
    var ro = new ResizeObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(apply, 180);
    });
    ro.observe(el);
    el._lg = { ro: ro, filter: filter, timer: timer };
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

  function refresh() {
    var els = document.querySelectorAll('[data-refract]');
    var allow = motionAllowed() && supportsRefraction() && window.innerWidth >= 900;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (allow) {
        var r = parseInt(el.getAttribute('data-refract-radius') || '30', 10);
        var b = parseInt(el.getAttribute('data-refract-bezel') || '22', 10);
        enable(el, r, b, 16);
      } else {
        disable(el);
      }
    }
  }

  function initSheen() {
    if (window._gbaSheenBound) return;
    window._gbaSheenBound = true;
    document.addEventListener('pointermove', function (event) {
      if (!motionAllowed()) return;
      var card = event.target && event.target.closest ? event.target.closest('.glass') : null;
      if (!card) return;
      var r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      card.style.setProperty('--mx', (((event.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (((event.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
    }, { passive: true });
    document.addEventListener('pointerout', function (event) {
      var card = event.target && event.target.closest ? event.target.closest('.glass') : null;
      if (!card) return;
      if (event.relatedTarget && card.contains(event.relatedTarget)) return;
      card.style.setProperty('--mx', '28%');
      card.style.setProperty('--my', '0%');
    }, { passive: true });
  }

  function watch() {
    var scheduled = false;
    function schedule() {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(function () { scheduled = false; refresh(); });
    }
    try {
      new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class'] });
      new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion', 'data-theme'] });
    } catch (err) {}
    window.addEventListener('resize', schedule, { passive: true });
  }

  function init() {
    initSheen();
    watch();
    refresh();
  }

  window.GBA_GLASS = { refresh: refresh, enable: enable, disable: disable, supportsRefraction: supportsRefraction };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
